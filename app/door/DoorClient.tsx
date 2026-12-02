"use client";

import { RevokedBanner } from "@/components/RevokedBanner";
import { passBoughtIn, replayKind } from "@/lib/reasons";
import { RunLabel } from "@/components/RunLabel";
import { useEffect, useRef, useState } from "react";
import type { Check } from "@/lib/badge";
import { CheckList } from "@/components/CheckList";
import { AgentPanel } from "./AgentPanel";
import { VerdictStage } from "@/components/VerdictStage";
import { linesFromChecks } from "@/lib/verdictlines";
import { STEP_ORDER } from "@/lib/steps";
import { STAGE_VISITORS } from "@/lib/visitorsui";

type Visitor = "stranger" | "revoked" | "borrowed" | "badged";

// Same names and blurbs as the landing page's stage.
const VISITORS = STAGE_VISITORS as { id: Visitor; name: string; blurb: string }[];

type Done = {
  status: number;
  lane?: string | null;
  body: {
    verdict?: string;
    reasons?: string[];
    idpName?: string | null;
    receipt?: { txHash: string; explorer: { ccdexplorer: string; ccdscan: string }; feePaidByYou: string; idpName: string | null; paid?: string; pass?: { expiresAt: string; uses: number } | null };
    data?: { fact?: string };
  };
};

type Status = {
  missing: Record<Visitor, string[]>;
  agent?: { ready: boolean; liveModel: boolean };
  facilitator: boolean;
  balances: { badgedCcd: number | null; sponsorCcd: number | null };
  receiptsPersisted: boolean;
  price?: string;
  passes?: { badged: boolean; llm: boolean };
};

type ReplayRow = { at: string; verdict: "admitted" | "refused"; reasons: string[]; checks: Check[]; txHash: string | null; explorerUrl: string | null; idpName: string | null };

export function DoorClient({ initialAgent }: { initialAgent?: { ready: boolean; liveModel: boolean } } = {}) {
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [checks, setChecks] = useState<Check[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [passNote, setPassNote] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [replay, setReplay] = useState(false);
  const [lastRuns, setLastRuns] = useState<Record<string, ReplayRow | null>>({});
  const [badgeless, setBadgeless] = useState<{ n: number; at: string | null } | null>(null);
  const verdictRef = useRef<HTMLDivElement>(null);

  async function loadStatus() {
    try {
      setStatus((await (await fetch("/api/demo/status", { cache: "no-store" })).json()) as Status);
    } catch {
      /* status is optional */
    }
  }
  useEffect(() => {
    fetch("/api/demo/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: Status) => setStatus(d))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!replay) return;
    fetch("/api/stats", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { refusedWithoutBadge?: number; lastWithoutBadgeAt?: string | null }) => setBadgeless({ n: d.refusedWithoutBadge ?? 0, at: d.lastWithoutBadgeAt ?? null }))
      .catch(() => undefined);
    fetch("/api/demo/last", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { last: Record<string, ReplayRow | null> }) => setLastRuns(d.last ?? {}))
      .catch(() => setLastRuns({}));
  }, [replay]);

  async function run(v: Visitor) {
    setVisitor(v);
    setChecks([]);
    setLog([]);
    setDone(null);
    setError(null);
    setPassNote(null);
    if (replay) return;
    if (status?.missing?.[v]?.length) {
      setError("This visitor isn't set up on this deployment yet. Its testnet account or badge is missing.");
      return;
    }
    setRunning(true);
    try {
      const res = await fetch("/api/demo/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitor: v }) });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error ?? `The run couldn't start (HTTP ${res.status}).`);
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const msg = JSON.parse(line.slice(6));
          if (msg.type === "check") {
            const c = msg.check as Check;
            // The paid retry re-runs the free steps (cached). Keep one row per step, newest wins.
            setChecks((prev) => [...prev.filter((p) => p.step !== c.step), c].sort((a, b) => a.step - b.step));
          } else if (msg.type === "event") {
            const e = msg.event as { type: string; amount?: string; from?: string; withPayment?: boolean; withPass?: boolean; savedPass?: boolean };
            const text =
              e.type === "knock" ? (e.savedPass ? "Knocking with the pass it bought on an earlier run." : e.withPass ? "Knocking again with the pass it just bought." : e.withPayment ? "Knocking again, payment attached." : "Knocking.") : e.type === "payment_required" ? `Herald asks for ${Number(e.amount) / 1e6} CCD.` : e.from === "someone else's wallet"
                    ? "Signing a sponsored payment from its own wallet (not the badge owner's). No money moves unless Herald accepts it."
                    : "Signing a sponsored payment from its own wallet, the one its owner registered.";
            setLog((l) => [...l, text]);
          } else if (msg.type === "done") {
            setDone({ status: msg.status, lane: msg.lane, body: msg.body });
            setPassNote(msg.passReused ? "Pass reused, no new payment: admitted on the pass from an earlier run." : msg.reuse ? (msg.reuse.status === 200 ? "Second request with the pass: admitted in the fast lane, pass reused, no new payment." : `Pass reuse refused: ${(msg.reuse.reasons ?? []).join(" ")}`) : null);
          } else if (msg.type === "error") {
            setError(msg.message);
          }
        }
      }
    } catch {
      setError("The connection dropped. Try again.");
    } finally {
      setRunning(false);
      void loadStatus();
      verdictRef.current?.focus({ preventScroll: true });
    }
  }

  const replayRow = replay && visitor ? lastRuns[visitor] : null;
  const shownChecks = replay ? (replayRow?.checks ?? []) : checks;
  const verdict = replay
    ? replayRow
      ? replayKind(replayRow)
      : null
    : done
      ? done.lane === "free"
        ? "free"
        : done.status === 429
          ? "throttled"
          : done.status === 200
            ? "admitted"
            : done.status === 403
              ? "refused"
              : "unavailable"
      : null;
  const reasons = replay ? replayRow?.reasons : done?.body.reasons;
  const txHash = replay ? replayRow?.txHash : done?.body.receipt?.txHash;
  const ccdexplorer = replay ? replayRow?.explorerUrl : done?.body.receipt?.explorer.ccdexplorer;
  const ccdscan = txHash ? `https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${txHash}` : null;
  const idp = replay ? replayRow?.idpName : (done?.body.receipt?.idpName ?? done?.body.idpName);
  // A pass reuse has no tx of its own: link the tx that bought the pass.
  const liveBought = (done?.body.receipt as { boughtIn?: string; explorer?: { ccdexplorer?: string } } | undefined)?.boughtIn;
  const bought = replay ? (replayRow ? passBoughtIn(replayRow) : null) : liveBought ? { tx: liveBought, url: done?.body.receipt?.explorer?.ccdexplorer ?? null } : null;

  const who = visitor ? VISITORS.find((v) => v.id === visitor)! : null;
  const stageVerdict = verdict === "admitted" || verdict === "refused" || verdict === "free" || verdict === "throttled" ? verdict : replay && visitor === "stranger" && !replayRow ? "free" : null;
  const lines = linesFromChecks(shownChecks, { txHash: txHash ?? null, explorerUrl: ccdexplorer ?? null });
  const waiting = running ? "Checking…" : verdict === "unavailable" ? "Door closed" : replay && visitor && !replayRow && visitor !== "stranger" ? "No real run yet" : !visitor ? "Waiting for a knock" : null;

  const isIdle = !visitor && !running;
  const visitorGrid = (
  <div className={isIdle ? "mt-5 grid grid-cols-2 gap-2" : "mt-3 grid grid-cols-2 gap-2"} role="group" aria-label="Choose a visitor">
    {VISITORS.map((v) => {
      const missing = status?.missing?.[v.id] ?? [];
      return (
        <button key={v.id} onClick={() => run(v.id)} disabled={running} aria-pressed={visitor === v.id} className="vbtn flex flex-col items-start gap-1 p-3 text-left disabled:opacity-60">
          <span className="block text-base font-medium">{v.name}</span>
          <span className="block text-base leading-snug text-text-muted">{v.blurb}</span>
          {!replay && missing.length ? (
            <span className="t-label mt-1 block">Not set up yet</span>
          ) : (
            <RunLabel replay={replay} kind={v.id === "badged" ? "pays" : v.id === "borrowed" ? "refused_payment" : "free"} passLive={v.id === "badged" && !!status?.passes?.badged} price={status?.price} />
          )}
        </button>
      );
    })}
  </div>
  );

  return (
    <div>
      <div ref={verdictRef} tabIndex={-1} className="outline-none">
        <VerdictStage
          size="door"
          idle={
            isIdle ? (
              <div className="idle" data-testid="door-idle">
                <div className="idle-row">
                  <div className="idle-door" aria-hidden="true">
                    <i className="idle-glow" />
                    <i className="idle-leaf" />
                    <i className="idle-knob" />
                    <i className="idle-sill" />
                  </div>
                  <div className="min-w-0">
                    <p className="t-label text-text-muted">{replay ? "Replay" : "Live · testnet"}</p>
                    <h2 className="idle-title">The door is closed. Send someone to knock.</h2>
                    <p className="idle-sub">
                      {replay
                        ? "Pick a visitor to see the last real run it made at this door. Nothing is sent."
                        : "Pick a visitor. It knocks on the real door, the checks run in front of you, and only the Badged one pays."}
                    </p>
                  </div>
                </div>
                {visitorGrid}
              </div>
            ) : undefined
          }
          label={replay ? "REPLAY" : visitor ? "LIVE" : null}
          running={running}
          who={who ? `${who.name}. ${who.blurb}.`.replace(/\.\./g, ".") : "Nobody yet. Pick a visitor below."}
          lines={lines}
          verdict={stageVerdict}
          animate={!replay}
          runKey={`${visitor}-${replay}-${done ? 1 : 0}`}
          note={
            <>
              {waiting ? <p className="text-base text-text-muted">{waiting}</p> : null}
              {verdict === "free" || (replay && visitor === "stranger" && !replayRow) ? (
                <p className="text-base">
                  {replay && !replayRow
                    ? badgeless
                      ? `Turned away to the free tier ${badgeless.n} ${badgeless.n === 1 ? "time" : "times"}${badgeless.at ? `; last at ${new Date(badgeless.at).toUTCString().slice(5, 22)} UTC` : ""}.`
                      : "Loading the live counter…"
                    : "No badge, so it gets the teaser: the title and the first paragraph. The full article is for the fast lane."}
                </p>
              ) : null}
              {verdict === "throttled" ? <p className="text-base">429. The free tier for this hour is used up. The answer explains how to take the fast lane.</p> : null}
              {reasons?.length ? <p className="text-base text-text">{reasons.join(" ")}</p> : null}
            </>
          }
        >
          <RevokedBanner checks={shownChecks} reasons={reasons} />
          {verdict === "admitted" ? (
            <div className="mt-3 space-y-1 text-base text-text-muted">
              <p>Fee paid by you: {replay ? "0 CCD (sponsored)" : (done?.body.receipt?.feePaidByYou ?? "0 CCD")}</p>
              {done?.body.receipt?.paid ? <p>{done.body.receipt.paid}</p> : null}
              {passNote ? <p className="text-text">{passNote}</p> : null}
              <p>Who stands behind this agent: a real person, over 18, birthday never shown, proved with Concordium ID{idp ? ` (Identity Provider: ${idp})` : ""}. Herald never learns who.</p>
              {done?.body.data?.fact ? <p>What it got: {done.body.data.fact}</p> : null}
            </div>
          ) : null}
          {!txHash && bought ? (
            <p className="mt-3 text-base text-text-muted" data-testid="pass-bought">
              Pass bought in tx{" "}
              {bought.url ? (
                <a href={bought.url} target="_blank" rel="noreferrer" className="font-mono">
                  {bought.tx.slice(0, 8)}…
                </a>
              ) : (
                <span className="font-mono">{bought.tx.slice(0, 8)}…</span>
              )}
            </p>
          ) : null}
          {txHash ? (
            <p className="mt-3 font-mono text-sm break-all text-text-muted">
              tx {txHash}
              <br />
              {ccdexplorer ? (
                <a href={ccdexplorer} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center">
                  CCDExplorer
                </a>
              ) : null}
              {" · "}
              {ccdscan ? (
                <a href={ccdscan} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center">
                  CCDScan
                </a>
              ) : null}
            </p>
          ) : null}
          {error ? <p className="mt-2 text-base text-seal">{error}</p> : null}
          {log.length && !replay ? (
            <ol className="mt-4 border-t border-rule pt-3 text-base text-text-muted">
              {log.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ol>
          ) : null}
          <details className="mt-4 border-t border-rule" open={running || undefined}>
            <summary className="t-label flex min-h-12 cursor-pointer items-center">All {STEP_ORDER.length} checks</summary>
            <div className="pb-2">
              <CheckList checks={shownChecks} running={running} />
            </div>
          </details>
        </VerdictStage>
      </div>

      <div className="mt-6 flex min-h-12 flex-wrap items-center justify-between gap-3">
        <p className="t-label text-text-muted tnum">
          {status?.balances.badgedCcd != null ? <>Badged: {status.balances.badgedCcd.toFixed(2)} testnet CCD · </> : null}
          {status?.balances.sponsorCcd != null ? <>Fee sponsor: {status.balances.sponsorCcd.toFixed(2)} testnet CCD</> : null}
        </p>
        <label className="flex min-h-12 shrink-0 cursor-pointer items-center gap-3 text-base">
          <input type="checkbox" checked={replay} onChange={(e) => setReplay(e.target.checked)} className="h-5 w-5 accent-[var(--text)]" />
          Replay last run
        </label>
      </div>

      {isIdle ? null : visitorGrid}

      {status && !replay && Object.values(status.missing ?? {}).some((m) => m.length) ? (
        <p className="mt-4 border border-rule px-3 py-2 text-base text-text-muted">
          This deployment isn&apos;t connected to all the demo agents&apos; testnet accounts yet. The Stranger works now; the others light up once their accounts are in.
        </p>
      ) : null}

      {replay ? (
        <p className="mt-4 border border-text px-3 py-2 text-base">
          <strong className="font-mono tracking-[0.06em]">REPLAY.</strong> You&apos;re looking at the last real run{replayRow ? ` from ${new Date(replayRow.at).toLocaleString()}` : ""}, not a live one.
        </p>
      ) : null}

      <AgentPanel ready={!!(status?.agent ?? initialAgent)?.ready} liveModel={!!(status?.agent ?? initialAgent)?.liveModel} replay={replay} passLive={!!status?.passes?.llm} price={status?.price} />

      {status && !status.receiptsPersisted ? <p className="mt-3 t-label text-text-muted">Receipts are kept in memory on this deployment: not persisted.</p> : null}
    </div>
  );
}
