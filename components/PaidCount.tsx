/** The one real number in the hero: paid admissions so far, read from the receipts store by the server. Nothing if unknown. */
export function PaidCount({ n, className = "" }: { n: number | undefined; className?: string }) {
  if (n === undefined) return null;
  return (
    <p className={`items-baseline gap-3 ${className}`} data-testid="paid-count">
      <span className="font-serif text-[2.5rem] leading-none font-semibold tnum">{n.toLocaleString("en")}</span>
      <span className="t-label text-text-muted">paid {n === 1 ? "admission" : "admissions"} at the door so far, on testnet</span>
    </p>
  );
}
