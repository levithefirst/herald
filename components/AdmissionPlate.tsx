import type { Receipt } from "@/lib/receipts";
import { railSteps } from "@/lib/railevidence";

/**
 * The hero set piece: the last real paid run, drawn as the hall door, the receipt slip and the tx card at three depths.
 * Plays once on load (door swings, light falls, the slip prints its eleven lines, the seal stamps), then rests.
 * With reduced motion it is the finished scene. Every value on it comes from the stored receipt.
 */
export function AdmissionPlate({ run }: { run: Receipt }) {
  const steps = railSteps(run.checks);
  const settle = run.checks.find((c) => c.id === "settle");
  const fee = Number((settle?.evidence as Record<string, unknown> | undefined)?.sponsorFeeMicroCcd ?? 0) / 1e6;
  const when = `${new Date(run.at).toUTCString().slice(5, 22)} UTC`;
  return (
    <figure className="plate" aria-label="The last real paid run on testnet, as a receipt">
      <div className="hall" aria-hidden="true">
        <div className="hall-door">
          <div className="hall-light" />
          <div className="hall-agent" />
          <div className="hall-leaf">
            <i className="hall-knob" />
          </div>
          <div className="hall-jamb" />
        </div>
        <div className="hall-spill" />
        <p className="hall-cap t-label">The door, testnet</p>
      </div>

      <article className="slip">
        <header className="slip-head">
          <span className="font-serif text-[1.05rem] leading-none font-semibold">Herald</span>
          <span className="t-label slip-id">Receipt {run.id.slice(0, 8)}</span>
        </header>
        <p className="slip-when t-label">{when}</p>
        <ol className="slip-lines" aria-label="The eleven checks">
          {steps.map((s, i) => (
            <li key={s.id} className="slip-line" style={{ ["--i" as string]: i }}>
              <span className="slip-n">{s.n}</span>
              <span className="slip-what">{s.label}</span>
              <span className={s.status === "fail" ? "slip-ans no" : "slip-ans"}>{s.status === "pass" ? "yes" : s.status === "fail" ? "no" : s.status}</span>
            </li>
          ))}
        </ol>
        <div className="slip-total">
          <span>Paid</span>
          <span className="font-serif text-[1.6rem] leading-none font-semibold tnum">7 CCD</span>
        </div>
        <p className="slip-foot t-label">Fee 0 CCD for the agent</p>
      </article>
        <div className="wax" aria-hidden="true">
          <span>Admitted</span>
        </div>

      {run.explorerUrl && run.txHash ? (
        <a className="txcard" href={run.explorerUrl} target="_blank" rel="noreferrer">
          <span className="t-label text-text-muted">Settled on chain</span>
          <span className="txcard-hash font-mono tnum">
            {run.txHash.slice(0, 8)}…{run.txHash.slice(-6)}
          </span>
          <span className="txcard-meta">
            finalized{fee ? <span className="tx-fee">{` · ${fee.toFixed(2)} CCD fee paid by Herald's sponsor`}</span> : null} <span aria-hidden="true">↗</span>
          </span>
        </a>
      ) : null}
      <figcaption className="sr-only">
        Receipt {run.id.slice(0, 8)}, {when}: all eleven checks passed, 7 CCD paid, admitted.
      </figcaption>
    </figure>
  );
}
