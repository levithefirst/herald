/**
 * One knock-and-pay, the way an agent does it: knock with the badge, read the 402, refuse to pay above a ceiling,
 * sign a sponsored x402 payment with the agent's own wallet, knock again with it. Used by the local MCP door,
 * the LLM agent and its scripted fallback. Never prints key material.
 */
import { decodePaymentRequiredHeader } from "@x402/core/http";
import type { PaymentRequired } from "@x402/core/types";
import { signPayment, type Transport } from "./visitor";
import type { LoadedWallet } from "./wallet";

export interface PayResult {
  ok: boolean;
  status: number;
  paid: boolean;
  /** "pass" when an existing X-Herald-Pass was reused (no new payment). */
  via: "payment" | "pass" | "none";
  priceMicroCcd: string | null;
  txHash: string | null;
  explorer: string | null;
  pass: string | null;
  content: unknown;
  reasons: string[];
  refusedPrice?: boolean;
  /** Pass reuse: the tx that bought the pass. */
  boughtInTx?: string | null;
  /** A pass bought on this payment: when it expires. */
  passExpiresAt?: string | null;
  /** A pass was offered and refused (expired, used up, revoked), so this result paid or tried to pay afresh. */
  passRefused?: boolean;
}

export function parse402(r: { headers: Record<string, string>; body: Record<string, unknown> }): PaymentRequired | null {
  const raw = r.headers["payment-required"];
  if (raw) return decodePaymentRequiredHeader(raw);
  return (r.body.x402 as PaymentRequired | undefined) ?? null;
}

export async function knockAndPay(o: {
  transport: Transport;
  badge: string;
  wallet: LoadedWallet;
  maxMicroCcd: bigint;
  pass?: string | null;
  onEvent?: (e: { type: string; detail: string }) => void | Promise<void>;
  sign?: typeof signPayment;
}): Promise<PayResult> {
  const base: Record<string, string> = { "x-agent-badge": o.badge };
  if (o.pass) base["x-herald-pass"] = o.pass;
  const first = await o.transport(base);
  const done = (r: typeof first, extra: Partial<PayResult>): PayResult => {
    const b = r.body as { data?: unknown; reasons?: string[]; receipt?: { txHash?: string; boughtIn?: string; explorer?: { ccdexplorer?: string }; pass?: { expiresAt?: string } | null } };
    return {
      ok: r.status === 200,
      status: r.status,
      paid: false,
      via: "none",
      priceMicroCcd: null,
      txHash: b.receipt?.txHash ?? null,
      explorer: b.receipt?.explorer?.ccdexplorer ?? null,
      pass: r.headers["x-herald-pass"] ?? null,
      content: b.data ?? null,
      reasons: b.reasons ?? [],
      boughtInTx: b.receipt?.boughtIn ?? null,
      passExpiresAt: b.receipt?.pass?.expiresAt ?? null,
      ...extra,
    };
  };
  if (first.status === 200) return done(first, { via: o.pass ? "pass" : "none" });
  // A stored pass that no longer works (expired, used up, revoked): forget it and knock once more without it.
  if (o.pass) return { ...(await knockAndPay({ ...o, pass: null })), passRefused: true };
  if (first.status !== 402) return done(first, {});
  const pr = parse402(first);
  const req = pr?.accepts[0];
  if (!pr || !req) return done(first, { reasons: ["The door asked for payment but sent no terms."] });
  await o.onEvent?.({ type: "quote", detail: `The door asks ${req.asset === "CCD" ? `${Number(req.amount) / 1e6} CCD` : `${req.amount} ${req.asset}`} to ${req.payTo.slice(0, 8)}…, fees sponsored by ${String(req.extra?.feePayer ?? "?").slice(0, 8)}…` });
  if (req.asset !== "CCD" || BigInt(req.amount) > o.maxMicroCcd) {
    return { ...done(first, {}), refusedPrice: true, priceMicroCcd: req.amount, reasons: [`Price ${req.amount} ${req.asset} is above my ceiling of ${o.maxMicroCcd} microCCD. Not paying.`] };
  }
  await o.onEvent?.({ type: "sign", detail: "Signing a sponsored x402 payment from my own wallet." });
  const sig = await (o.sign ?? signPayment)(pr, o.wallet, { badges: {}, wallets: {}, maxPayMicroCcd: o.maxMicroCcd.toString() });
  const second = await o.transport({ ...base, "payment-signature": sig });
  return done(second, { paid: second.status === 200, via: second.status === 200 ? "payment" : "none", priceMicroCcd: req.amount });
}
