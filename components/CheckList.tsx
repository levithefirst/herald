import type { Check } from "@/lib/badge";
import { ExplorerLink } from "./Explorer";
import { STEP_LABELS, STEP_ORDER } from "@/lib/steps";

export const ALL_STEPS: { step: number; label: string }[] = STEP_ORDER.map((id, i) => ({ step: i + 1, label: STEP_LABELS[id] }));

/** Each step ends in a plain mono word: no tick or cross icons. Fail is the only one in seal red. */
function Mark({ status }: { status: Check["status"] | "pending" | "unreached" }) {
  const word = { pass: "yes", fail: "no", skip: "skip", pending: "…", unreached: "·" }[status];
  const label = { pass: "passed", fail: "failed", skip: "skipped", pending: "waiting", unreached: "not reached" }[status];
  return (
    <span role="img" aria-label={label} className={`inline-block w-9 shrink-0 font-mono text-[0.8125rem] leading-5 uppercase tracking-[0.06em] ${status === "fail" ? "text-seal" : status === "pass" ? "text-text" : "text-text-muted"}`}>
      {word}
    </span>
  );
}

function short(v: unknown): string {
  const s = String(v);
  return /^[0-9a-f]{64}$/.test(s) ? `${s.slice(0, 10)}…${s.slice(-6)}` : s;
}

const LINK_KEYS = new Set(["ccdexplorer", "ccdscan", "attestation", "howToProve", "registryEntry", "anchorTx"]);
const LINK_TEXT: Record<string, string> = { ccdexplorer: "CCDExplorer", ccdscan: "CCDScan", attestation: "Proof, re-verified live", howToProve: "How to prove it", registryEntry: "Registry entry", anchorTx: "Anchored on chain (CCDExplorer)" };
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
                          <>
                            {short(v)} <ExplorerLink value={typeof v === "string" ? v : null} field={k} />
                          </>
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
