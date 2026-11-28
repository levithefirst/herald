"use client";

import { RevokedBanner } from "./RevokedBanner";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Check } from "@/lib/badge";
import { CheckList } from "./CheckList";
import { displayReasons, passBoughtIn, replayKind } from "@/lib/reasons";

type Row = { at: string; verdict: "admitted" | "refused"; reasons: string[]; checks: Check[]; txHash: string | null; explorerUrl: string | null; source: string };
type Stats = { admitted: number; refused: number; lastKnockAt: string | null; refusedWithoutBadge?: number; lastWithoutBadgeAt?: string | null };

const WHO: { id: string; name: string }[] = [
  { id: "badged", name: "Badged crawler" },
  { id: "revoked", name: "Revoked crawler" },
  { id: "borrowed", name: "Borrowed badge" },
  { id: "stranger", name: "Anonymous scraper" },
  { id: "llm", name: "Real AI agent" },
];

function ago(iso: string | null, now: number) {
  if (!iso) return "no knocks yet";
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return "last knock just now";
  if (m < 60) return `last knock ${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `last knock ${h} h ago` : `last knock ${Math.round(h / 24)} days ago`;
}

/** The front door on /: the last real run of each visitor, auto-replaying (labelled REPLAY), and a live counter. */
export function FrontDoor({ initial }: { initial?: { last?: Record<string, Row | null>; stats?: Stats } } = {}) {
  // Server-rendered data when it came back in time; otherwise undefined until the client fetch lands.
  const [last, setLast] = useState<Record<string, Row | null> | undefined>(initial?.last);
  const [stats, setStats] = useState<Stats | null>(initial?.stats ?? null);
  const [i, setI] = useState(0);
  const [pinned, setPinned] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/demo/last", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { last: Record<string, Row | null> }) => setLast(d.last ?? {}))
      .catch(() => undefined);
    fetch("/api/stats", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: Stats) => setStats(d))
      .catch(() => undefined);
    const t = setInterval(() => setNow(Date.now()), 30_000);
    const first = setTimeout(() => setNow(Date.now()), 0);
    return () => {
      clearInterval(t);
      clearTimeout(first);
    };
  }, []);

  useEffect(() => {
    if (pinned) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const t = setInterval(() => setI((x) => (x + 1) % WHO.length), 7000);
    return () => clearInterval(t);
  }, [pinned]);

  const who = WHO[i]!;
  const row = last?.[who.id] ?? null;

  return (
    <section aria-labelledby="front-door-h" className="dark rounded-2xl border border-divider bg-bg p-4 text-text sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="front-door-h" className="font-serif text-2xl font-semibold">
          The door, live on testnet
        </h2>
        <p className="text-sm text-text-2" aria-live="polite">
          {stats ? (
            <>
              <span className="text-ok">{stats.admitted} agents admitted</span>, <span className="text-no">{stats.refused} refused</span>, {now ? ago(stats.lastKnockAt, now) : "…"}
            </>
          ) : (
            "Loading the live counter…"
          )}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Visitors">
        {WHO.map((w, k) => (
          <button
            key={w.id}
            role="tab"
            aria-selected={k === i}
            onClick={() => {
              setI(k);
              setPinned(true);
            }}
            className={`rounded-full border px-3 py-1.5 text-sm ${k === i ? "border-seal bg-surface-2" : "border-border bg-surface hover:bg-surface-2"}`}
          >
            {w.name}
          </button>
        ))}
      </div>

      <div className="mt-4 min-h-[260px] rounded-xl border border-divider bg-surface p-4" role="tabpanel">
        <p className="text-xs font-medium tracking-wide text-warn">
          REPLAY{row ? ` · last real run, ${new Date(row.at).toUTCString().slice(5, 22)} UTC` : ""}
          {row?.source === "demo:llm-scripted" ? " · SCRIPTED agent" : ""}
        </p>
        {row ? (
          <>
            <p className={`mt-2 font-serif text-4xl font-semibold ${replayKind(row) === "admitted" ? "text-ok" : replayKind(row) === "refused" ? "text-no" : "text-warn"}`}>
              {{ admitted: "ADMITTED", refused: "REFUSED", free: "FREE TIER", throttled: "FREE TIER USED" }[replayKind(row)]}
            </p>
            {row.reasons.length ? <p className="mt-1">{displayReasons(row).join(" ")}</p> : null}
            <RevokedBanner checks={row.checks} reasons={row.reasons} />
            {passBoughtIn(row) ? (
              <p className="mt-1 text-sm" data-testid="pass-bought">
                Pass bought in tx{" "}
                <a href={passBoughtIn(row)!.url ?? row.explorerUrl ?? "#"} target="_blank" rel="noreferrer" className="font-mono">
                  {passBoughtIn(row)!.tx.slice(0, 8)}…
                </a>
              </p>
            ) : row.explorerUrl ? (
              <p className="mt-1 text-sm">
                <a href={row.explorerUrl} target="_blank" rel="noreferrer">
                  Payment on CCDExplorer
                </a>
              </p>
            ) : null}
            {row.checks.length ? (
              <div className="mt-3">
                <CheckList checks={row.checks} steps={row.checks.map((c) => ({ step: c.step, label: c.label }))} compact />
              </div>
            ) : null}
          </>
        ) : last === undefined ? (
          <p className="mt-2 text-text-2">Loading the last real runs…</p>
        ) : who.id === "stranger" ? (
          // Badge-less knocks are counted, not written as receipts, so this tile shows the counter.
          <>
            <p className="mt-2 font-serif text-4xl font-semibold text-no">FREE TIER</p>
            <p className="mt-1" data-testid="badgeless-count">
              {stats
                ? `Turned away to the free tier ${stats.refusedWithoutBadge ?? 0} ${stats.refusedWithoutBadge === 1 ? "time" : "times"}${stats.lastWithoutBadgeAt ? `; last at ${new Date(stats.lastWithoutBadgeAt).toUTCString().slice(5, 22)} UTC` : ""}.`
                : "Loading the live counter…"}
            </p>
            <p className="mt-1 text-sm text-text-2">No badge, so no receipt: Herald only counts these.</p>
          </>
        ) : (
          <p className="mt-2 text-text-2">No run on the current door yet.</p>
        )}
      </div>
      <p className="mt-4">
        <Link href="/door" className="btn-press inline-block rounded-sm bg-seal px-6 py-3 font-medium text-on-seal no-underline hover:bg-seal-hover">
          Run them live
        </Link>
      </p>
    </section>
  );
}
