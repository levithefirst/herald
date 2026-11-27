/**
 * What a visitor's run button will do, said before anyone clicks: replay, pay, or reuse a live pass.
 * Borrowed signs a payment that Herald refuses, so it never says "pays".
 */
export type RunKind = "pays" | "refused_payment" | "free";

export function runLabel(o: { replay: boolean; kind: RunKind; passLive: boolean; price?: string }): string {
  if (o.replay) return "Show last run";
  if (o.kind === "free") return "Run live (no payment)";
  if (o.kind === "refused_payment") return "Run live (signs a payment Herald refuses)";
  if (o.passLive) return "Run live (pass reused, no new payment)";
  return `Run live (pays ${o.price ?? "7 CCD"} on testnet)`.replace(/pays ([\d.]+) CCD on testnet/, "pays $1 testnet CCD");
}

export function RunLabel(props: Parameters<typeof runLabel>[0]) {
  return <span className="mt-1 block text-xs font-medium text-seal">{runLabel(props)}</span>;
}
