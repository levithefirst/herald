/**
 * The demo Anonymous scraper has no badge, so the door only counts it (no receipt). The demo runner writes one
 * replay row per run instead, as lib/door.ts intends for demo visitors, so REPLAY on /door and / has something real.
 */
import { newReceipt, type Receipt } from "./receipts";
import { STEP_LABELS } from "./steps";
import { FREE_TIER_REPLAY, THROTTLED_REPLAY } from "./reasons";
import type { Check } from "./badge";

export function strangerReplayReceipt(final: { status: number; headers: Record<string, string> }, resource: string): Receipt {
  const lane = final.headers["x-herald-lane"] ?? (final.status === 429 ? "throttled" : final.status === 200 ? "free" : "refused");
  const detail = lane === "free" ? FREE_TIER_REPLAY : lane === "throttled" ? THROTTLED_REPLAY : "No badge. Nobody has vouched for this agent.";
  const check: Check = { step: 1, id: "badge", label: STEP_LABELS.badge, status: "fail", detail, evidence: { lane, httpStatus: final.status } };
  return newReceipt({ badge: null, verdict: "refused", reasons: [detail], checks: [check], txHash: null, explorerUrl: null, idpName: null, resource, source: "demo:stranger" });
}
