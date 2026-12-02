import { railSteps } from "@/lib/railevidence";
import { FREE_STEPS } from "@/lib/steps";

type CheckLike = { id: string; status: string; detail?: string; evidence?: Record<string, unknown> };

/**
 * The eleven door checks as one rail: the free check (steps 1 to 7) and the paid door (8 to 11), each step with the
 * real evidence line from a stored run. Horizontal from lg up, vertical on phones. Lights up as it scrolls in.
 */
export function CheckRail({ checks }: { checks?: CheckLike[] }) {
  const steps = railSteps(checks);
  return (
    <div className="rail" data-testid="check-rail">
      <div className="rail-phases" aria-hidden="true">
        <p className="rail-phase" style={{ ["--span" as string]: FREE_STEPS }}>
          <span>Free check</span>
          <span className="text-text-muted">steps 1 to {FREE_STEPS}, no payment</span>
        </p>
        <p className="rail-phase is-paid" style={{ ["--span" as string]: steps.length - FREE_STEPS }}>
          <span>Paid door</span>
          <span className="text-text-muted">steps {FREE_STEPS + 1} to {steps.length}</span>
        </p>
      </div>
      <ol className="rail-steps">
        {steps.map((s, i) => (
          <li key={s.id} className={`rail-step ${s.id === "person" ? "is-person" : ""} ${s.id === "admitted" ? "is-end" : ""} ${i >= FREE_STEPS ? "is-paid" : ""}`} style={{ ["--i" as string]: i }}>
            <span className="rail-node" aria-hidden="true" />
            <span className="rail-n t-label tnum">{s.n}</span>
            <span className="rail-label">{s.label}</span>
            {s.evidence ? <span className="rail-ev">{s.evidence}</span> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
