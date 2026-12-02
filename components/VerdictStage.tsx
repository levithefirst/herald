import type { ReactNode } from "react";
import type { StageLine, StageVerdict } from "@/lib/verdictlines";

/**
 * The verdict stage, shared by / and /door. A door frames it; check lines arrive one by one in mono, each ending in a
 * plain word; then the verdict lands in serif. ADMITTED opens the door a little more; REFUSED keeps it shut with the
 * seal in the gap. Both verdict words always occupy the same grid cell and swap by opacity: no layout shift.
 * Presentational only (no state), so the server can render the first verdict.
 */
export function VerdictStage({
  label,
  who,
  lines,
  verdict,
  running = false,
  animate = false,
  runKey = 0,
  note,
  size = "hero",
  idle,
  children,
}: {
  label: "REPLAY" | "LIVE" | null;
  who: string;
  lines: StageLine[];
  verdict: StageVerdict | null;
  running?: boolean;
  animate?: boolean;
  runKey?: number | string;
  note?: ReactNode;
  size?: "hero" | "door";
  /** Before anyone has knocked: a designed resting state replaces the empty verdict and check lines. */
  idle?: ReactNode;
  children?: ReactNode;
}) {
  const step = 220;
  const verdictDelay = animate ? lines.length * step + 180 : 0;
  const pending = !verdict;
  if (idle) {
    return (
      <section className={`stage stage-idle ${size === "door" ? "p-5 sm:p-8" : "p-5 sm:p-7"}`} aria-label="The door" data-testid="verdict-stage">
        {idle}
        {children}
      </section>
    );
  }
  return (
    <section className={`stage ${size === "door" ? "p-5 sm:p-8" : "p-5 sm:p-7"}`} aria-label="The door" data-testid="verdict-stage">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {label ? <span className={`stage-label ${label === "REPLAY" ? "stage-replay" : "text-text-muted"}`}>{label}</span> : null}
            {running ? <span className="stage-label text-text-muted">knocking…</span> : null}
          </div>
          <p className="t-label mt-3 text-text-muted">Visitor</p>
          <p className="mt-1 text-lg leading-snug">{who}</p>
        </div>
        <div className={`door shrink-0 ${size === "door" ? "w-[72px] sm:w-[120px]" : "w-[64px] sm:w-[104px]"}`} data-open={verdict === "admitted" ? "true" : "false"} aria-hidden="true">
          <div className="door-frame" />
          <div className="door-gap" />
          <div className="door-leaf" />
          {verdict !== "admitted" ? <span key={`seal-${runKey}`} className={`door-seal ${animate && verdict === "refused" ? "press" : ""}`} style={animate ? { animationDelay: `${verdictDelay}ms` } : undefined} /> : null}
        </div>
      </div>

      <div className="verdict mt-5" aria-live="polite" aria-atomic="true">
        <p className="verdict-word" data-on={verdict === "admitted"} style={{ transitionDelay: verdict === "admitted" ? `${verdictDelay}ms` : "0ms" }} aria-hidden={verdict !== "admitted"}>
          Admitted
        </p>
        <p className="verdict-word is-refused" data-on={verdict === "refused"} style={{ transitionDelay: verdict === "refused" ? `${verdictDelay}ms` : "0ms" }} aria-hidden={verdict !== "refused"}>
          Refused
        </p>
        <p className="verdict-word is-long" data-on={verdict === "free"} style={{ transitionDelay: verdict === "free" ? `${verdictDelay}ms` : "0ms" }} aria-hidden={verdict !== "free"}>
          Free tier
        </p>
        <p className="verdict-word is-long" data-on={verdict === "throttled"} style={{ transitionDelay: verdict === "throttled" ? `${verdictDelay}ms` : "0ms" }} aria-hidden={verdict !== "throttled"}>
          Free tier used
        </p>
        <p className="verdict-word is-pending" data-on={pending} aria-hidden={!pending}>
          <span className="sr-only">{running ? "Checking" : "No verdict yet"}</span>
          <span aria-hidden="true">{running ? "…" : "Waiting"}</span>
        </p>
      </div>

      <ol key={`lines-${runKey}`} className="checks mt-5" aria-label="Checks">
        {lines.map((l, i) => (
          <li key={l.key} className={`check-line ${animate ? "anim" : ""}`} style={animate ? { animationDelay: `${i * step}ms` } : undefined}>
            <span className="what">{l.what}</span>
            {l.href ? (
              <a href={l.href} target="_blank" rel="noreferrer" className="t-label shrink-0 text-text-muted" aria-label={`tx: ${l.what}, on CCDExplorer`}>
                tx
              </a>
            ) : null}
            <span className={`ans ${l.ans === "no" ? "no" : ""}`}>{l.ans}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3 min-h-[3rem] text-sm leading-6 text-text-muted">{note}</div>
      {children}
    </section>
  );
}
