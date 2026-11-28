/**
 * Client-safe refusal wording shared by the door (lib/badge.ts REASONS) and the pages that show receipts.
 */
/** The door's refusal for a revoked badge (lib/badge.ts REASONS.revoked). */
export const REVOKED_REASON = "This agent was revoked by its owner.";
export const PAYMENT_INVALID = "The payment didn't check out.";
export const SETTLE_FAILED = "The payment couldn't be settled on chain.";
export const NONCE_OVERLAP = "Two runs from the same wallet overlapped; this payment was not sent.";

/** The facilitator's code for two payments signed with the same account nonce (overlapping runs). */
export function isNonceOverlap(reason: string | null | undefined): boolean {
  return !!reason && /preflight_nonce_mismatch|nonce_mismatch|duplicate nonce/i.test(reason);
}

export const OLD_NO_DETAIL = "The payment was refused before anything was sent (no detail was recorded for this older row).";

/** The facilitator's or the door's code in a check detail, e.g. "… (invalid_sender_signature)". */
function codeOf(detail: string): string | null {
  return detail.match(/\(([a-z][a-z0-9_]+)\)\s*$/)?.[1] ?? null;
}

/**
 * One plain line for a failed paid-path check (payment, payer, settle), from its own detail: nonce, signature,
 * payee, amount, expiry or the facilitator's code. Null when the detail says nothing more than the generic line.
 */
export function paidRefusalLine(detail: string | undefined): string | null {
  if (!detail) return null;
  const code = codeOf(detail);
  const m = `${detail} ${code ?? ""}`.toLowerCase();
  if (isNonceOverlap(m)) return NONCE_OVERLAP;
  if (/nonce/.test(m)) return "The payment's account nonce didn't line up with the chain, so nothing was sent.";
  if (/not valid x402|transaction_format|version_field|unsupported_scheme|network_mismatch/.test(m)) return `The payment header wasn't a valid x402 Concordium payment${code ? ` (${code})` : ""}, so nothing was sent.`;
  if (/signature/.test(m)) return "The payment's signature didn't verify against the payer's keys on chain, so nothing was sent.";
  if (/recipient|pay_?to/.test(m)) return "The payment was addressed to the wrong account, so nothing was sent.";
  if (/insufficient/.test(m)) return "The payer's wallet didn't have enough for the payment, so nothing was sent.";
  if (/amount|doesn't match what i asked for/.test(m)) return "The payment didn't match the quote (amount, asset or payee), so nothing was sent.";
  if (/expir/.test(m)) return "The payment had expired before Herald could settle it, so nothing was sent.";
  if (/sponsor/.test(m)) return "The payment's fee sponsor didn't match Herald's, so nothing was sent.";
  if (/already used/.test(m)) return "That signed payment was already used once, so it wasn't accepted again.";
  if (code && code !== "error" && code !== "unknown") return `The payment was refused by the facilitator (${code}).`;
  return null;
}

/**
 * Reasons as shown on /receipts and the front door. A generic paid-path line ("The payment didn't check out.", or
 * couldn't be settled) is replaced with the failing check's own cause; old rows with no detail say so.
 */
export function displayReasons(r: { reasons: string[]; checks: { id: string; status?: string; detail?: string }[] }): string[] {
  const failing = r.checks.filter((c) => (c.id === "payment" || c.id === "payer" || c.id === "settle") && (c.status === undefined || c.status === "fail"));
  const specific = failing.map((c) => paidRefusalLine(c.detail)).find((x): x is string => !!x) ?? null;
  return r.reasons.map((x) => (x === PAYMENT_INVALID || x === SETTLE_FAILED ? (specific ?? OLD_NO_DETAIL) : x));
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
