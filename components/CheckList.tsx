import type { Check } from "@/lib/badge";

export const ALL_STEPS: { step: number; label: string }[] = [
  { step: 1, label: "Badge present" },
  { step: 2, label: "Trusted registry" },
  { step: 3, label: "Registered and active" },
  { step: 4, label: "Card untouched" },
  { step: 5, label: "Badge well-formed" },
  { step: 6, label: "A person stands behind it" },
  { step: 7, label: "Payment required" },
  { step: 8, label: "Payer is the badge holder" },
  { step: 9, label: "Settled on chain" },
  { step: 10, label: "Admitted" },
];

function Mark({ status }: { status: Check["status"] | "pending" | "unreached" }) {
  const common = "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full";
  if (status === "pass")
    return (
      <span className={`${common} bg-ok`} role="img" aria-label="passed">
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="var(--bg)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (status === "fail")
    return (
      <span className={`${common} bg-no`} role="img" aria-label="failed">
        <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="var(--bg)" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </span>
    );
  if (status === "skip")
    return (
      <span className={`${common} border-2 border-warn`} role="img" aria-label="skipped">
        <span className="h-0.5 w-2 bg-warn" />
      </span>
    );
  return <span role="img" className={`${common} border-2 ${status === "pending" ? "border-border" : "border-divider"}`} aria-label={status === "pending" ? "waiting" : "not reached"} />;
}

function short(v: unknown): string {
  const s = String(v);
  return /^[0-9a-f]{64}$/.test(s) ? `${s.slice(0, 10)}…${s.slice(-6)}` : s;
}

const LINK_KEYS = new Set(["ccdexplorer", "ccdscan", "attestation", "howToProve"]);
const LINK_TEXT: Record<string, string> = { ccdexplorer: "CCDExplorer", ccdscan: "CCDScan", attestation: "Proof, re-verified live", howToProve: "How to prove it" };
const HIDE_KEYS = new Set(["source", "chain", "badge"]);

export function CheckList({ checks, steps = ALL_STEPS, running = false, compact = false }: { checks: Check[]; steps?: { step: number; label: string }[]; running?: boolean; compact?: boolean }) {
  const byStep = new Map(checks.map((c) => [c.step, c]));
  const failedAt = checks.find((c) => c.status === "fail")?.step;
  const nextPending = running ? steps.find((s) => !byStep.has(s.step))?.step : undefined;
  return (
    <ol className="flex flex-col gap-2" aria-live="polite">
      {steps.map((s) => {
        const c = byStep.get(s.step);
        const status = c ? c.status : failedAt && s.step > failedAt ? "unreached" : s.step === nextPending ? "pending" : "unreached";
        const ev = c?.evidence ? Object.entries(c.evidence).filter(([k, v]) => v !== null && v !== "" && !HIDE_KEYS.has(k)) : [];
        return (
          <li key={s.step} className={`${c ? "check-in" : ""} flex gap-3`}>
            <Mark status={status} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-5">
                <span className="text-text-2 tabular-nums">{s.step}.</span> <span className={c ? "text-text" : "text-text-2"}>{c?.label ?? s.label}</span>
                {status === "pending" ? <span className="ml-2 text-text-2">checking…</span> : null}
              </p>
              {c?.detail ? <p className={`mt-0.5 text-sm ${c.status === "fail" ? "text-no" : c.status === "skip" ? "text-warn" : "text-text-2"}`}>{c.detail}</p> : null}
              {!compact && ev.length ? (
                <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-xs text-text-2">
                  {ev.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt>{k}</dt>
                      <dd className="min-w-0 break-all">
                        {LINK_KEYS.has(k) ? (
                          <a href={String(v)} target="_blank" rel="noreferrer">
                            {LINK_TEXT[k] ?? k}
                          </a>
                        ) : (
                          short(v)
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
