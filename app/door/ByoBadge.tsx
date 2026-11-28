"use client";

import { RevokedBanner } from "@/components/RevokedBanner";
import { ExplorerLink } from "@/components/Explorer";
import { BadgeLine } from "@/components/BadgeLine";
import { CIS8_EXAMPLE_BADGE, CIS8_EXAMPLE_LABEL } from "@/lib/examples";
import { useEffect, useState } from "react";
import type { Check } from "@/lib/badge";
import { CheckList } from "@/components/CheckList";
import { FREE_STEPS } from "@/lib/steps";
import { ALL_STEPS } from "@/components/CheckList";

type Byo = {
  status: number;
  verdict: "payment_required" | "admitted" | "refused";
  reasons: string[];
  checks: Check[];
  quote: { price: { display: string }; payTo: string; feePayer: string | null; expiresInSeconds: number; network: string } | null;
  passTerms: string;
  howToPay: { curl: string; cli: string; mcp: string };
};

/** Paste any badge: steps 1 to 7 live, then the real 402 for it. Never signs anything. */
export function ByoBadge({ defaultBadge = CIS8_EXAMPLE_BADGE }: { defaultBadge?: string } = {}) {
  // Preselected and checked on load: agent-llm's badge, which passes and has an Ethereum key linked with CIS-8,
  // so a judge sees a passing badge, a real 402 and the Linked-key step with zero input.
  const [badge, setBadge] = useState(defaultBadge);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Byo | null>(null);
  const [badgeChecked, setBadgeChecked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultBadge) void check(defaultBadge);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    await check(badge.trim());
  }

  async function check(b: string) {
    setRes(null);
    setError(null);
    if (!b) {
      setError("Paste a badge first.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/byo?badge=${encodeURIComponent(b)}`);
      const j = await r.json();
      if (!r.ok && r.status !== 403 && !("verdict" in j)) setError(j.message ?? `HTTP ${r.status}`);
      else {
        setRes(j as Byo);
        setBadgeChecked(b);
      }
    } catch {
      setError("Couldn't reach Herald. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="byo-h" className="mt-6 rounded-xl border border-divider bg-surface p-4 sm:p-6">
      <h2 id="byo-h" className="font-serif text-xl font-semibold">
        Bring your own badge
      </h2>
      <p className="mt-1 text-sm text-text-2">Paste any testnet agent badge. Herald runs steps 1 to {FREE_STEPS} live and shows you the real 402 your agent would get. It never signs anything for you.</p>
      {badge === CIS8_EXAMPLE_BADGE ? (
        <p className="mt-1 text-sm" data-testid="byo-default">
          Preselected: the AI agent&apos;s badge, which passes and is linked to an Ethereum key with CIS-8. Paste your own to replace it.
        </p>
      ) : null}
      <form onSubmit={go} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="byo" className="sr-only">
          Your badge
        </label>
        <input
          id="byo"
          value={badge}
          onChange={(e) => setBadge(e.target.value)}
          placeholder="JyP9… or ccd:4221…/cis-2:JyP9…"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-md border border-border bg-bg px-3 py-2.5 font-mono text-sm text-text placeholder:text-text-2"
        />
        <button type="submit" disabled={busy} className="btn-press rounded-sm border border-border px-5 py-2.5 text-sm font-medium hover:bg-surface-2 disabled:opacity-60">
          {busy ? "Knocking…" : "Knock with it"}
        </button>
      </form>
      <p className="mt-2 text-sm">
        <button
          type="button"
          onClick={() => {
            setBadge(CIS8_EXAMPLE_BADGE);
            void check(CIS8_EXAMPLE_BADGE);
          }}
          className="text-left underline decoration-dotted underline-offset-2 hover:text-seal"
        >
          {CIS8_EXAMPLE_LABEL}
        </button>
      </p>
      {error ? <p className="mt-3 text-sm text-no">{error}</p> : null}
      {res ? (
        <div className="mt-4" aria-live="polite">
          {res.quote ? (
            <div className="rounded-md border border-ok p-3">
              <p className="font-serif text-2xl font-semibold text-ok">402: pay {res.quote.price.display}</p>
              <p className="mt-1 text-sm">{res.passTerms}</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-xs text-text-2">
                <dt>payTo</dt>
                <dd className="break-all">
                  {res.quote.payTo} <ExplorerLink value={res.quote.payTo} />
                </dd>
                <dt>feePayer</dt>
                <dd className="break-all">
                  {res.quote.feePayer ?? "?"} <ExplorerLink value={res.quote.feePayer} /> (Herald&apos;s sponsor: you pay no fee)
                </dd>
                <dt>expires</dt>
                <dd>{res.quote.expiresInSeconds} s after signing</dd>
              </dl>
              <p className="mt-3 text-sm">Pay it with your own wallet:</p>
              <pre className="mt-1 overflow-x-auto rounded bg-bg p-2 font-mono text-xs">{`${res.howToPay.curl}\n\n${res.howToPay.cli}\n\n${res.howToPay.mcp}`}</pre>
            </div>
          ) : (
            <p className={`font-serif text-2xl font-semibold ${res.verdict === "admitted" ? "text-ok" : "text-no"}`}>{res.verdict === "admitted" ? "ADMITTED" : "REFUSED"}</p>
          )}
          {res.reasons.length ? <p className="mt-2">{res.reasons.join(" ")}</p> : null}
          <BadgeLine checks={res.checks} badge={badgeChecked} />
          <RevokedBanner checks={res.checks} reasons={res.reasons} />
          <div className="mt-3">
            <CheckList checks={res.checks} steps={ALL_STEPS.slice(0, FREE_STEPS + 1)} compact />
          </div>
        </div>
      ) : null}
    </section>
  );
}
