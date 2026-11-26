/** Door steps: the single source of order, numbers and labels. No Node imports, so the UI can use it. */
export type StepId = "badge" | "registry" | "active" | "card" | "wellformed" | "linked" | "person" | "payment" | "payer" | "settle" | "admitted";

export const STEP_ORDER: StepId[] = ["badge", "registry", "active", "card", "wellformed", "linked", "person", "payment", "payer", "settle", "admitted"];

export const STEP_LABELS: Record<StepId, string> = {
  badge: "Badge present",
  registry: "Trusted registry",
  active: "Registered and active",
  card: "Card untouched",
  wellformed: "Badge well-formed",
  linked: "Linked key",
  person: "A person stands behind it",
  payment: "Payment required",
  payer: "Payer is the badge holder",
  settle: "Settled on chain",
  admitted: "Admitted",
};

export function stepOf(id: StepId): number {
  return STEP_ORDER.indexOf(id) + 1;
}

/** How many steps the free check runs (everything before payment). */
export const FREE_STEPS = STEP_ORDER.indexOf("person") + 1;
