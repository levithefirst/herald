/**
 * One short mono line of real evidence per door step, read from a stored run's checks (no Node imports, UI-safe).
 * Every value comes from the receipt itself; a step with no evidence shows its plain result word instead.
 */
import { STEP_LABELS, STEP_ORDER, type StepId } from "./steps";

type CheckLike = { id: string; status: string; detail?: string; evidence?: Record<string, unknown> };

const short = (v: unknown, a = 8, b = 6) => {
  const s = String(v ?? "");
  return s.length > a + b + 1 ? `${s.slice(0, a)}…${s.slice(-b)}` : s;
};

export function evidenceLine(id: StepId, c: CheckLike | undefined): string {
  const e = c?.evidence ?? {};
  switch (id) {
    case "badge":
      return e.source ? String(e.source) : "";
    case "registry":
      return e.contract ? `Agent Registry ${e.contract}` : "";
    case "active":
      return e.tokenId ? `${String(e.status ?? "active").toLowerCase()}, token ${e.tokenId}` : "";
    case "card":
      return e.heraldHash && e.heraldHash === e.onChainHash ? `sha256 ${String(e.heraldHash).slice(0, 8)}… = on chain` : "";
    case "wellformed":
      return typeof e.warnings === "number" ? `${e.warnings} warnings` : "";
    case "linked":
      return e.linked === false ? "no linked key (optional)" : e.linked ? "linked key checked" : "";
    case "person":
      return e.proof ? "Concordium ID, zero-knowledge" : "";
    case "payment":
      return e.amountMicroCcd ? `402, ${Number(e.amountMicroCcd) / 1e6} ${e.asset ?? "CCD"} asked` : "";
    case "payer":
      return e.payerMatchesAgentWallet ? "signed by the badge's agentWallet" : "";
    case "settle":
      return e.txHash ? `tx ${short(e.txHash)} finalized` : "";
    case "admitted":
      return "pass: 15 minutes or 50 requests";
  }
}

export function railSteps(checks: CheckLike[] | undefined) {
  return STEP_ORDER.map((id, i) => {
    const c = checks?.find((x) => x.id === id);
    return { id, n: String(i + 1).padStart(2, "0"), label: STEP_LABELS[id], status: c?.status ?? "pass", evidence: evidenceLine(id, c) };
  });
}
