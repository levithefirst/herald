/**
 * The visitor agent. Same code for the CLI (over HTTP) and the /door demo runner (in-process, streamed).
 * Four visitors: stranger (no badge), revoked, borrowed (badged agent's badge, stranger's wallet), badged.
 */
import { x402Client } from "@x402/core/client";
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentRequired } from "@x402/core/types";
import { ExactConcordiumScheme } from "@x402/concordium/exact/client";
import type { LoadedWallet } from "./wallet";
import { NETWORK } from "./x402";

export const VISITORS = ["stranger", "revoked", "borrowed", "badged"] as const;
export type VisitorKind = (typeof VISITORS)[number];

export interface TransportResponse {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}
export type Transport = (headers: Record<string, string>) => Promise<TransportResponse>;

export interface VisitorSetup {
  badges: { badged?: string; revoked?: string };
  wallets: { badged?: LoadedWallet; revoked?: LoadedWallet; stranger?: LoadedWallet };
  grpcUrl?: string;
  maxPayMicroCcd?: string;
  /** Badged visitor: reuse a pass from an earlier run before paying again. */
  passKeeper?: PassKeeper;
  /** Override for tests; defaults to the official @x402/concordium client scheme. */
  sign?: (pr: PaymentRequired, payer: LoadedWallet, s: VisitorSetup) => Promise<string>;
}

export type VisitEvent = { type: "knock"; withPayment: boolean; withPass?: boolean; savedPass?: boolean } | { type: "payment_required"; amount: string; asset: string; payTo?: string; feePayer?: string | null } | { type: "paying"; from: "own wallet" | "someone else's wallet" };

export interface VisitResult {
  visitor: VisitorKind;
  final: TransportResponse;
  paid: boolean;
  /** Badged visitor only: a second request with the X-Herald-Pass it just bought (no new payment). */
  reuse?: TransportResponse;
  /** Badged visitor only: admitted on a pass bought in an earlier run, so no new payment. */
  passReused?: boolean;
}

/** Where the demo badged visitor keeps its pass between runs (server-side; see lib/demopass.ts). */
export interface PassKeeper {
  get(): Promise<string | null>;
  set(token: string, expiresAt: string | null): Promise<void>;
  clear(): Promise<void>;
}

export function plan(kind: VisitorKind, s: VisitorSetup): { badge?: string; payer?: LoadedWallet; missing: string[] } {
  const missing: string[] = [];
  const need = <T>(v: T | undefined, name: string) => {
    if (!v) missing.push(name);
    return v;
  };
  switch (kind) {
    case "stranger":
      return { missing };
    case "revoked":
      return { badge: need(s.badges.revoked, "VISITOR_REVOKED_BADGE"), payer: s.wallets.revoked, missing };
    case "borrowed":
      return { badge: need(s.badges.badged, "VISITOR_BADGED_BADGE"), payer: need(s.wallets.stranger, "VISITOR_STRANGER_WALLET_EXPORT"), missing };
    case "badged":
      return { badge: need(s.badges.badged, "VISITOR_BADGED_BADGE"), payer: need(s.wallets.badged, "VISITOR_BADGED_WALLET_EXPORT"), missing };
  }
}

/**
 * Operator boxes whose egress blocks gRPC (CONCORDIUM_SUBMIT_VIA=wallet-proxy) read the payer's nonce from the
 * testnet wallet-proxy instead. CCD payments only need the nonce; signing is unchanged.
 */
function walletProxyScheme(payer: LoadedWallet): ExactConcordiumScheme {
  const scheme = new ExactConcordiumScheme({ accountAddress: payer.address, signer: payer.signer });
  const proxy = process.env.CONCORDIUM_WALLET_PROXY_URL || "https://wallet-proxy.testnet.concordium.com";
  (scheme as unknown as { createGrpcClient: () => unknown }).createGrpcClient = () => ({
    async getNextAccountNonce(addr: { address: string }) {
      const r = await fetch(`${proxy}/v0/accNonce/${addr.address}`);
      if (!r.ok) throw new Error(`wallet-proxy nonce lookup failed: ${r.status}`);
      const { SequenceNumber } = await import("@concordium/web-sdk");
      return { nonce: SequenceNumber.create(BigInt(((await r.json()) as { nonce: number }).nonce)), allFinal: true };
    },
  });
  return scheme;
}

export async function signPayment(paymentRequired: PaymentRequired, payer: LoadedWallet, s: VisitorSetup): Promise<string> {
  const scheme =
    process.env.CONCORDIUM_SUBMIT_VIA === "wallet-proxy"
      ? walletProxyScheme(payer)
      : new ExactConcordiumScheme({ accountAddress: payer.address, signer: payer.signer }, s.grpcUrl ? { grpcUrl: s.grpcUrl } : undefined);
  const client = new x402Client()
    .register(NETWORK, scheme)
    .setSpendControls({ allowedAssets: [{ network: NETWORK, asset: paymentRequired.accepts[0]?.asset ?? "CCD", maxAmountPerPayment: s.maxPayMicroCcd ?? process.env.VISITOR_MAX_PAY_ATOMIC ?? "10000000" }] });
  const payload = await client.createPaymentPayload(paymentRequired);
  return encodePaymentSignatureHeader(payload);
}

export async function visit(kind: VisitorKind, transport: Transport, s: VisitorSetup, onEvent?: (e: VisitEvent) => void | Promise<void>): Promise<VisitResult> {
  const p = plan(kind, s);
  if (p.missing.length) throw new Error(`visitor "${kind}" is not set up: missing ${p.missing.join(", ")}`);
  const headers: Record<string, string> = {};
  if (p.badge) headers["x-agent-badge"] = p.badge;
  if (kind === "badged" && s.passKeeper) {
    const saved = await s.passKeeper.get().catch(() => null);
    if (saved) {
      await onEvent?.({ type: "knock", withPayment: false, withPass: true, savedPass: true });
      const r = await transport({ ...headers, "x-herald-pass": saved });
      if (r.status === 200) return { visitor: kind, final: r, paid: false, passReused: true };
      // Expired, used up or revoked: forget it and pay once more.
      await s.passKeeper.clear().catch(() => {});
    }
  }
  await onEvent?.({ type: "knock", withPayment: false });
  const first = await transport(headers);
  if (first.status !== 402 || !p.payer) return { visitor: kind, final: first, paid: false };

  const raw = first.headers["payment-required"] ?? first.headers["PAYMENT-REQUIRED"];
  const pr: PaymentRequired = raw ? decodePaymentRequiredHeader(raw) : (first.body.x402 as PaymentRequired);
  const req = pr.accepts[0]!;
  await onEvent?.({ type: "payment_required", amount: req.amount, asset: req.asset, payTo: req.payTo, feePayer: (req.extra?.feePayer as string | undefined) ?? null });
  await onEvent?.({ type: "paying", from: kind === "borrowed" ? "someone else's wallet" : "own wallet" });
  const sig = await (s.sign ?? signPayment)(pr, p.payer, s);
  await onEvent?.({ type: "knock", withPayment: true });
  const second = await transport({ ...headers, "payment-signature": sig });
  const pass = second.headers["x-herald-pass"];
  if (second.status !== 200 || !pass || kind !== "badged") return { visitor: kind, final: second, paid: second.status === 200 };
  const exp = ((second.body.receipt as { pass?: { expiresAt?: string } } | undefined)?.pass?.expiresAt as string | undefined) ?? null;
  await s.passKeeper?.set(pass, exp).catch(() => {});
  await onEvent?.({ type: "knock", withPayment: false, withPass: true });
  const reuse = await transport({ ...headers, "x-herald-pass": pass });
  return { visitor: kind, final: second, paid: true, reuse };
}

export function httpTransport(url: string): Transport {
  return async (headers) => {
    const res = await fetch(url, { headers });
    const h: Record<string, string> = {};
    res.headers.forEach((v, k) => (h[k.toLowerCase()] = v));
    let body: Record<string, unknown> = {};
    try {
      body = (await res.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    return { status: res.status, headers: h, body };
  };
}
