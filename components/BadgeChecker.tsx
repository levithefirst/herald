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
          className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2.5 font-mono text-sm text-text placeholder:text-text-2"
        />
        <button type="submit" disabled={busy} className="btn-press rounded-sm bg-seal px-5 py-2.5 text-sm font-medium text-on-seal hover:bg-seal-hover disabled:opacity-60">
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
          className="text-left underline decoration-dotted underline-offset-2 hover:text-seal"
        >
          {CIS8_EXAMPLE_LABEL}
        </button>
      </p>
      <div className="mt-4 min-h-6">
        {error ? <p className="text-sm text-no">{error}</p> : null}
        {result ? (
          <div className="rounded-lg border border-divider bg-surface p-4">
            <p className="font-serif text-2xl font-semibold" style={{ color: result.verdict === "pass" ? "var(--ok)" : result.verdict === "warn" ? "var(--warn)" : "var(--no)" }}>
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
