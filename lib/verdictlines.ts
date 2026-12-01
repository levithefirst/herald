/**
 * The verdict stage's check lines, built only from a real check row (a replay or a live stream). Client-safe.
 * At most five lines, in door order, ending at the first "no" (the door stops there). Each ends in a plain word.
 */
export type CheckLike = { id: string; status: string; detail?: string; evidence?: Record<string, unknown> };
export type StageLine = { key: string; what: string; ans: "yes" | "no"; href?: string };
export type StageVerdict = "admitted" | "refused" | "free" | "throttled";

const find = (checks: CheckLike[], id: string) => checks.find((c) => c.id === id);

export function linesFromChecks(checks: CheckLike[], o: { txHash?: string | null; explorerUrl?: string | null } = {}): StageLine[] {
  const out: StageLine[] = [];
  const push = (l: StageLine) => {
    out.push(l);
    return l.ans === "no";
  };
  const badge = find(checks, "badge");
  if (badge?.status === "fail") {
    push({ key: "badge", what: "badge shown at the door", ans: "no" });
    return out;
  }
  const registry = find(checks, "registry");
  if (registry && push({ key: "registry", what: "badge found in Agent Registry", ans: registry.status === "fail" ? "no" : "yes" })) return out;
  const active = find(checks, "active");
  if (active && push({ key: "active", what: "badge not revoked", ans: active.status === "fail" ? "no" : "yes" })) return out;
  const card = find(checks, "card");
  const wellformed = find(checks, "wellformed");
  if (card?.status === "fail" || wellformed?.status === "fail") {
    push({ key: "card", what: "card matches its on-chain hash", ans: "no" });
    return out;
  }
  const person = find(checks, "person");
  if (person && person.status !== "pending" && push({ key: "person", what: "Concordium ID proof valid", ans: person.status === "pass" ? "yes" : "no" })) return out;
  const payment = find(checks, "payment");
  const payer = find(checks, "payer");
  const settle = find(checks, "settle");
  if (payment?.status === "fail") {
    push({ key: "payment", what: "x402 payment accepted", ans: "no" });
    return out;
  }
  if (payer && push({ key: "payer", what: "paid from the badge's own wallet", ans: payer.status === "fail" ? "no" : "yes" })) return out;
  const reused = payment?.evidence?.pass === "reused";
  if (settle?.status === "pass") {
    const href = typeof settle.evidence?.ccdexplorer === "string" ? settle.evidence.ccdexplorer : undefined;
    push({ key: "settle", what: "x402 pass paid, fee sponsored", ans: "yes", href });
  } else if (settle?.status === "fail") {
    push({ key: "settle", what: "x402 payment settled on chain", ans: "no" });
  } else if (reused) {
    const href = typeof payment?.evidence?.ccdexplorer === "string" ? payment.evidence.ccdexplorer : undefined;
    push({ key: "settle", what: "x402 pass reused, no new payment", ans: "yes", href });
  } else if (!checks.length && o.txHash) {
    // A pinned replay that carries only its transaction.
    push({ key: "settle", what: "x402 pass paid, fee sponsored", ans: "yes", href: o.explorerUrl ?? undefined });
  }
  return out.slice(0, 5);
}

export function verdictOf(row: { verdict?: string; checks?: { id: string; evidence?: Record<string, unknown> }[] } | null | undefined): StageVerdict | null {
  if (!row) return null;
  // The demo stranger's rows are the free tier (or its hourly limit), not a refusal: same rule as replayKind.
  const lane = row.checks?.find((c) => c.id === "badge")?.evidence?.lane;
  if (lane === "free") return "free";
  if (lane === "throttled") return "throttled";
  return row.verdict === "admitted" ? "admitted" : row.verdict === "refused" ? "refused" : null;
}
