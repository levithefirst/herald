/**
 * Client-safe refusal wording shared by the door (lib/badge.ts REASONS) and the pages that show receipts.
 */
export const PAYMENT_INVALID = "The payment didn't check out.";
export const SETTLE_FAILED = "The payment couldn't be settled on chain.";
export const NONCE_OVERLAP = "Two runs from the same wallet overlapped; this payment was not sent.";

/** The facilitator's code for two payments signed with the same account nonce (overlapping runs). */
export function isNonceOverlap(reason: string | null | undefined): boolean {
  return !!reason && /preflight_nonce_mismatch|nonce_mismatch|duplicate nonce/i.test(reason);
}

/**
 * Reasons as shown on /receipts and the front door. Rows written before r2f(6) said "The payment didn't check out."
 * (or couldn't be settled) for an overlapping-nonce refusal; the failing check's detail names the real cause.
 */
export function displayReasons(r: { reasons: string[]; checks: { id: string; detail?: string }[] }): string[] {
  const overlap = r.checks.some((c) => (c.id === "payer" || c.id === "settle") && isNonceOverlap(c.detail));
  if (!overlap) return r.reasons;
  return r.reasons.map((x) => (x === PAYMENT_INVALID || x === SETTLE_FAILED ? NONCE_OVERLAP : x));
}

export const FREE_TIER_REPLAY = "No badge, so the free tier: the title and the first paragraph only. The full article is for the fast lane.";
export const THROTTLED_REPLAY = "No badge, and the free tier for this hour was used up: a 429 that explains the fast lane.";

type ReplayLike = { verdict: string; checks: { id: string; evidence?: Record<string, unknown> }[] };

/** What a replay row shows as its headline: the demo stranger's rows are free-tier or throttled, not "refused". */
export function replayKind(r: ReplayLike): "admitted" | "refused" | "free" | "throttled" {
  const lane = r.checks.find((c) => c.id === "badge")?.evidence?.lane;
  if (lane === "free") return "free";
  if (lane === "throttled") return "throttled";
  return r.verdict === "admitted" ? "admitted" : "refused";
}

/** For a pass-reuse row: the tx that bought the pass, and its explorer link. */
export function passBoughtIn(r: { checks: { id: string; evidence?: Record<string, unknown> }[] }): { tx: string; url: string | null } | null {
  const ev = r.checks.find((c) => c.id === "payment" && c.evidence?.pass === "reused")?.evidence;
  const tx = typeof ev?.boughtIn === "string" ? ev.boughtIn : null;
  return tx ? { tx, url: typeof ev?.ccdexplorer === "string" ? ev.ccdexplorer : null } : null;
}
