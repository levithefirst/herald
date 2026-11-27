/**
 * Backfills the sponsored fee on paid receipts that were written with an unreadable or wrong fee (the "0.00 CCD"
 * rows from before r2f(4)). Facts come from the chain (gRPC on Vercel). Dry run unless `send` is true.
 */
import type { Check } from "./badge";
import type { Receipt, ReceiptStore } from "./receipts";
import { readableFee, spreadLine } from "./pricing";
import type { SettleFactsResult } from "./chain";

export interface BackfillRow {
  id: string;
  txHash: string;
  before: string;
  after: string | null;
  status: "fixed" | "would_fix" | "ok" | "unreadable";
}

/** True when the row's fee line or settle evidence doesn't hold a real fee. */
export function needsFee(r: Receipt): boolean {
  const fee = r.checks.find((c) => c.id === "settle")?.evidence?.sponsorFeeMicroCcd;
  const line = r.reasons[0] ?? "";
  // A real sponsored fee is a few CCD; anything under 0.001 CCD is the old unit mix-up, not a fee.
  const ok = typeof fee === "string" && readableFee(fee) !== null && BigInt(fee) >= 1000n;
  return !ok || / 0\.00 CCD|not readable/.test(line);
}

export async function backfillFees(store: ReceiptStore, facts: (tx: string) => Promise<SettleFactsResult | null>, o: { send: boolean; limit?: number }): Promise<BackfillRow[]> {
  const out: BackfillRow[] = [];
  for (const r of await store.listPaid(o.limit ?? 500)) {
    const before = r.reasons[0] ?? "";
    if (!needsFee(r)) {
      out.push({ id: r.id, txHash: r.txHash!, before, after: null, status: "ok" });
      continue;
    }
    const f = await facts(r.txHash!).catch(() => null);
    const fee = readableFee(f?.sponsorCostMicroCcd);
    if (!f || !fee) {
      out.push({ id: r.id, txHash: r.txHash!, before, after: null, status: "unreadable" });
      continue;
    }
    const pay = r.checks.find((c) => c.id === "payment")?.evidence ?? {};
    const priceAtomic = String(pay.amountMicroCcd ?? pay.amountAtomic ?? "7000000");
    const asset = String(pay.asset ?? "CCD");
    const payee = r.resource.startsWith("crawl:") || r.resource.startsWith("p.") ? "publisher" : "Herald";
    const after = spreadLine({ priceAtomic, asset, sponsorFeeMicroCcd: fee, payee });
    const checks: Check[] = r.checks.map((c) =>
      c.id === "settle" ? { ...c, evidence: { ...(c.evidence ?? {}), sponsorFeeMicroCcd: fee, sponsor: f.sponsor, senderFeeMicroCcd: f.senderCostMicroCcd } } : c,
    );
    const reasons = [after, ...r.reasons.slice(1)];
    if (o.send) await store.updatePaid(r.id, reasons, checks);
    out.push({ id: r.id, txHash: r.txHash!, before, after, status: o.send ? "fixed" : "would_fix" });
  }
  return out;
}
