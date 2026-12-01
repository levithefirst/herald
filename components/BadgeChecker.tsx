"use client";

import { RevokedBanner } from "./RevokedBanner";
import { BadgeLine } from "./BadgeLine";
import { useState } from "react";
import type { Check } from "@/lib/badge";
import { ALL_STEPS, CheckList } from "./CheckList";
import { FREE_STEPS } from "@/lib/steps";
import { CIS8_EXAMPLE_BADGE, CIS8_EXAMPLE_LABEL } from "@/lib/examples";

type Result = { verdict: "pass" | "warn" | "refused"; reasons: string[]; checks: Check[]; idpName: string | null };

export function BadgeChecker({ example }: { example?: string }) {
  const [badge, setBadge] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function check(e: React.FormEvent) {
    e.preventDefault();
    await checkBadge(badge.trim());
  }

  async function checkBadge(b: string) {
    if (!b) {
      setResult(null);
      setError("Paste a badge first.");
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/check?badge=${encodeURIComponent(b)}`);
      const j = await res.json();
      if (res.status === 400) setError(j.message ?? "That isn't a valid badge.");
      else {
        setResult(j as Result);
        setChecked(b);
      }
    } catch {
      setError("Couldn't reach Herald. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={check} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="badge" className="sr-only">
          Agent badge
        </label>
        <input
          id="badge"
          value={badge}
          onChange={(e) => setBadge(e.target.value)}
          placeholder={example ? `e.g. ${example}` : "Paste a badge, e.g. JyP9…"}
          autoComplete="off"
          spellCheck={false}
          className="min-h-12 min-w-0 flex-1 border border-border bg-surface px-3 font-mono text-base text-text placeholder:text-text-muted"
        />
        <button type="submit" disabled={busy} className="btn btn-primary btn-press disabled:opacity-60">
          {busy ? "Checking…" : "Check a badge"}
        </button>
      </form>
      <p className="mt-2 text-sm">
        <button
          type="button"
          onClick={() => {
            setBadge(CIS8_EXAMPLE_BADGE);
            void checkBadge(CIS8_EXAMPLE_BADGE);
          }}
          className="min-h-11 text-left underline decoration-dotted underline-offset-4"
        >
          {CIS8_EXAMPLE_LABEL}
        </button>
      </p>
      <div className="mt-4 min-h-6">
        {error ? <p className="text-sm text-no">{error}</p> : null}
        {result ? (
          <div className="border border-text bg-surface p-4 sm:p-5">
            <p className="font-serif text-3xl font-semibold" style={{ color: result.verdict === "pass" ? "var(--ok)" : result.verdict === "warn" ? "var(--warn)" : "var(--no)" }}>
              {result.verdict === "pass" ? "Would be let in to pay" : result.verdict === "warn" ? "Not confirmed right now" : "REFUSED"}
            </p>
            {result.reasons.length ? <p className="mt-1 text-sm">{result.reasons.join(" ")}</p> : null}
            <BadgeLine checks={result.checks} badge={checked} />
            <RevokedBanner checks={result.checks} reasons={result.reasons} />
            <div className="mt-4">
              <CheckList checks={result.checks} steps={ALL_STEPS.slice(0, FREE_STEPS)} compact />
            </div>
            {result.checks.some((c) => c.id === "person" && c.status === "fail") ? (
              <p className="mt-3 text-sm">
                Own this badge? <a href={`/prove/${encodeURIComponent(badge.trim())}`}>Prove a person stands behind it</a> with your Concordium Browser Wallet.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
