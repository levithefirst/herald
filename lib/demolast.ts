import { receipts, type Receipt, type ReceiptStore } from "./receipts";
import { VISITORS } from "./visitor";
import { PINNED_PAID_RUN } from "./pinnedpaid";

/**
 * The last real run of each demo visitor (REPLAY on / and /door). One indexed lookup per visitor
 * (`where source = $1 order by at desc limit 1`), so a flood of other rows can't evict it.
 * Only runs on the current door (schema_version).
 *
 * The badged visitor shows its latest PAID admission, the run that settled a 7 CCD payment on chain, not the pass
 * reuse that follows it in the same run (that row has no payment of its own). On a deployment with no stored paid run
 * it falls back to the pinned copy of the real one (lib/pinnedpaid.ts).
 */
export const KNOWN = [...VISITORS, "llm"] as const;

export async function last(v: string, given?: ReceiptStore): Promise<Receipt | null> {
  try {
    const store = given ?? receipts();
    if (v === "llm") {
      const rows = await Promise.all(["demo:llm-live", "demo:llm-scripted"].map((src) => store.lastBySource(src)));
      return rows.filter((x): x is Receipt => !!x).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
    }
    if (v === "badged") return (await store.lastPaidBySource("demo:badged")) ?? PINNED_PAID_RUN;
    return await store.lastBySource(`demo:${v}`);
  } catch {
    return v === "badged" ? PINNED_PAID_RUN : null;
  }
}

/** Every visitor's last real run (what /api/demo/last returns and what / renders on the server). */
export async function lastRuns(): Promise<Record<string, Receipt | null>> {
  const entries = await Promise.all(KNOWN.map(async (v) => [v, await last(v)] as const));
  return Object.fromEntries(entries);
}
