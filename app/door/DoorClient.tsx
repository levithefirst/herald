"use client";

import { RevokedBanner } from "@/components/RevokedBanner";
import { passBoughtIn, replayKind } from "@/lib/reasons";
import { RunLabel } from "@/components/RunLabel";
import { useEffect, useRef, useState } from "react";
import type { Check } from "@/lib/badge";
import { CheckList } from "@/components/CheckList";
import { AgentPanel } from "./AgentPanel";

type Visitor = "stranger" | "revoked" | "borrowed" | "badged";

const VISITORS: { id: Visitor; name: string; blurb: string }[] = [
  { id: "badged", name: "Badged crawler", blurb: "Registered, a real person behind it, the only one that pays" },
  { id: "revoked", name: "Revoked crawler", blurb: "Its owner pulled the badge" },
  { id: "borrowed", name: "Borrowed badge", blurb: "Someone else's badge, its own wallet. Never pays." },
  { id: "stranger", name: "Anonymous scraper", blurb: "No badge at all" },
];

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

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-text-2">
          {status?.balances.badgedCcd != null ? <>Badged crawler: {status.balances.badgedCcd.toFixed(2)} testnet CCD · </> : null}
          {status?.balances.sponsorCcd != null ? <>Fee sponsor: {status.balances.sponsorCcd.toFixed(2)} testnet CCD</> : null}
        </p>
        <label className="flex shrink-0 items-center gap-2 text-sm">
          <input type="checkbox" checked={replay} onChange={(e) => setReplay(e.target.checked)} className="h-4 w-4 accent-[var(--seal)]" />
          Replay last run
        </label>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Choose a visitor">
        {VISITORS.map((v) => {
          const missing = status?.missing?.[v.id] ?? [];
          const selected = visitor === v.id;
          return (
            <button
              key={v.id}
              onClick={() => run(v.id)}
              disabled={running}
              aria-pressed={selected}
              className={`min-h-[76px] rounded-lg border p-3 text-left transition-colors disabled:opacity-60 ${selected ? "border-seal bg-surface-2" : "border-border bg-surface hover:bg-surface-2"}`}
            >
              <span className="block font-medium">{v.name}</span>
              <span className="mt-0.5 block text-sm text-text-2">{v.blurb}</span>
              {!replay && missing.length ? (
                <span className="mt-1 block text-xs text-warn">Not set up yet</span>
              ) : (
                <RunLabel replay={replay} kind={v.id === "badged" ? "pays" : v.id === "borrowed" ? "refused_payment" : "free"} passLive={v.id === "badged" && !!status?.passes?.badged} price={status?.price} />
              )}
            </button>
          );
        })}
      </div>

      {status && !replay && Object.values(status.missing ?? {}).some((m) => m.length) ? (
        <p className="mt-4 rounded-md border border-divider px-3 py-2 text-sm text-text-2">
          This deployment isn&apos;t connected to all the demo agents&apos; testnet accounts yet. The Anonymous scraper works now; the others light up once their accounts are in.
        </p>
      ) : null}

      {replay ? (
        <p className="mt-4 rounded-md border border-warn px-3 py-2 text-sm text-warn">
          <strong>REPLAY.</strong> You&apos;re looking at the last real run{replayRow ? ` from ${new Date(replayRow.at).toLocaleString()}` : ""}, not a live one.
        </p>
      ) : null}

      <section aria-labelledby="verdict-h" className="mt-6 rounded-xl border border-divider bg-surface p-4 sm:p-6">
        <div ref={verdictRef} tabIndex={-1} className="min-h-[124px] outline-none" aria-live="polite">
          <h2 id="verdict-h" className="sr-only">
            Verdict
          </h2>
          {verdict === "admitted" ? (
            <p className="font-serif text-5xl font-semibold tracking-wide text-ok sm:text-6xl">ADMITTED</p>
          ) : verdict === "refused" ? (
            <p className="font-serif text-5xl font-semibold tracking-wide text-no sm:text-6xl">REFUSED</p>
          ) : verdict === "free" ? (
            <>
              <p className="font-serif text-4xl font-semibold tracking-wide text-warn sm:text-5xl">FREE TIER</p>
              <p className="mt-2 text-base">No badge, so it gets the teaser: the title and the first paragraph. The full article is for the fast lane.</p>
            </>
          ) : verdict === "throttled" ? (
            <>
              <p className="font-serif text-4xl font-semibold tracking-wide text-no sm:text-5xl">FREE TIER USED</p>
              <p className="mt-2 text-base">429. The free tier for this hour is used up. The answer explains how to take the fast lane.</p>
            </>
          ) : verdict === "unavailable" ? (
            <p className="font-serif text-3xl font-semibold text-warn">Door closed</p>
          ) : (
            replay && visitor === "stranger" && !replayRow ? (
              <>
                <p className="font-serif text-4xl font-semibold tracking-wide text-warn sm:text-5xl">FREE TIER</p>
                <p className="mt-2 text-base">{badgeless ? `Turned away to the free tier ${badgeless.n} ${badgeless.n === 1 ? "time" : "times"}${badgeless.at ? `; last at ${new Date(badgeless.at).toUTCString().slice(5, 22)} UTC` : ""}.` : "Loading the live counter…"}</p>
              </>
            ) : (
              <p className="font-serif text-3xl font-semibold text-text-2">{running ? "Checking…" : replay && visitor && !replayRow ? "No real run yet" : "Waiting for a knock"}</p>
            )
          )}
          {reasons?.length ? <p className="mt-2 text-base">{reasons.join(" ")}</p> : null}
          <RevokedBanner checks={shownChecks} reasons={reasons} />
          {verdict === "admitted" ? (
            <div className="mt-2 space-y-1 text-sm text-text-2">
              <p>Fee paid by you: {replay ? "0 CCD (sponsored)" : (done?.body.receipt?.feePaidByYou ?? "0 CCD")}</p>
              {done?.body.receipt?.paid ? <p>{done.body.receipt.paid}</p> : null}
              {passNote ? <p className="text-ok">{passNote}</p> : null}
              <p>Who stands behind this agent: a real, accountable person, proved with Concordium ID{idp ? ` (Identity Provider: ${idp})` : ""}. Herald never learns who.</p>
              {done?.body.data?.fact ? <p>What it got: {done.body.data.fact}</p> : null}
            </div>
          ) : null}
          {!txHash && bought ? (
            <p className="mt-3 text-sm text-text-2" data-testid="pass-bought">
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
            <p className="mt-3 font-mono text-xs break-all text-text-2">
              tx {txHash}
              <br />
              {ccdexplorer ? (
                <a href={ccdexplorer} target="_blank" rel="noreferrer">
                  CCDExplorer
                </a>
              ) : null}
              {" · "}
              {ccdscan ? (
                <a href={ccdscan} target="_blank" rel="noreferrer">
                  CCDScan
                </a>
              ) : null}
            </p>
          ) : null}
          {error ? <p className="mt-2 text-sm text-no">{error}</p> : null}
        </div>

        {log.length && !replay ? (
          <ol className="mt-4 border-t border-divider pt-3 text-sm text-text-2">
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
        ) : null}

        <div className="mt-4 border-t border-divider pt-4">
          <CheckList checks={shownChecks} running={running} />
        </div>
      </section>
      <AgentPanel ready={!!(status?.agent ?? initialAgent)?.ready} liveModel={!!(status?.agent ?? initialAgent)?.liveModel} replay={replay} passLive={!!status?.passes?.llm} price={status?.price} />

      {status && !status.receiptsPersisted ? <p className="mt-3 text-xs text-warn">Receipts are kept in memory on this deployment: not persisted.</p> : null}
    </div>
  );
}
