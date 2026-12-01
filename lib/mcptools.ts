/** The hosted MCP server's tools. No keys held: paying is the agent's job (see agents/mcp-door.ts). */
import { decodePaymentRequiredHeader } from "@x402/core/http";
import type { PaymentRequired } from "@x402/core/types";
import { publicVerdict, runFreeChecks } from "./badge";
import { badgeDeps } from "./deps";
import { localKnock, type LocalResponse } from "./localdoor";
import { receipts } from "./receipts";

export function quoteFrom(r: LocalResponse) {
  if (r.status !== 402) {
    return { quoted: false, status: r.status, lane: r.headers["x-herald-lane"] ?? null, reasons: (r.body.reasons as string[] | undefined) ?? [], body: r.status === 200 ? r.body : undefined };
  }
  const raw = r.headers["payment-required"];
  const pr: PaymentRequired = raw ? decodePaymentRequiredHeader(raw) : (r.body.x402 as PaymentRequired);
  const a = pr.accepts[0]!;
  return {
    quoted: true,
    status: 402,
    price: { amount: a.amount, asset: a.asset, display: a.asset === "CCD" ? `${Number(a.amount) / 1e6} CCD` : `${a.amount} ${a.asset} (atomic)` },
    payTo: a.payTo,
    feePayer: (a.extra?.feePayer as string | undefined) ?? null,
    network: a.network,
    expiresInSeconds: a.maxTimeoutSeconds,
    scheme: a.scheme,
    paymentRequired: pr,
    howToPay: "Sign an x402 exact payment from the badge's agentWallet (sponsored, zero fees) and call herald_submit with it as payment_signature.",
  };
}

export async function heraldCheckBadge(badge: string) {
  return publicVerdict(await runFreeChecks({ badge }, badgeDeps()));
}

export async function heraldQuote(url: string, badge?: string) {
  const r = await localKnock(url, badge ? { "x-agent-badge": badge } : {}, { source: "mcp" });
  return quoteFrom(r);
}

export async function heraldSubmit(url: string, badge: string, paymentSignature: string) {
  const r = await localKnock(url, { "x-agent-badge": badge, "payment-signature": paymentSignature }, { source: "mcp" });
  return { status: r.status, lane: r.headers["x-herald-lane"] ?? null, pass: r.headers["x-herald-pass"] ?? null, ...r.body };
}

export async function heraldReceipts(limit: number) {
  const rows = await receipts().list(Math.min(Math.max(limit, 1), 50));
  return rows.map((r) => ({ at: r.at, verdict: r.verdict, badge: r.badge, reasons: r.reasons, resource: r.resource, txHash: r.txHash, explorerUrl: r.explorerUrl }));
}
