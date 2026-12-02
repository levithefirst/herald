import { receipts, type ReceiptStore } from "./receipts";
import { PINNED_PAID_RUN } from "./pinnedpaid";

/**
 * How many paid admissions the door has made so far, read from the receipts store (never typed in): distinct
 * settlement transactions among admitted receipts. A pass reuse has no payment of its own, so it isn't counted.
 * If the store answers and is empty (a fresh deployment) the pinned real replay counts, as it is what the page
 * shows. If the store can't answer, this throws: the caller shows no number rather than a wrong one.
 */
export async function paidAdmissions(store: ReceiptStore = receipts()): Promise<number> {
  const n = await store.paidCount();
  return n > 0 ? n : PINNED_PAID_RUN.txHash ? 1 : 0;
}
