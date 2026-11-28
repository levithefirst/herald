"use client";
import { useState } from "react";
import { walletErrorMessage } from "@/lib/walleterrors";

const INSTALL = "https://chromewebstore.google.com/detail/concordium-wallet/mnnkpffndmickbiakofclnpoiajlegmg";

type State =
  | { s: "idle" }
  | { s: "busy"; line: string }
  | { s: "no-wallet" }
  | { s: "done"; statement: string; expiresAt: string; blockHash: string }
  | { s: "error"; message: string };

async function readJson(r: Response) {
  try {
    return await r.json();
  } catch {
    return { message: `Herald answered ${r.status} without JSON.` };
  }
}

/** The wallet returns an SDK object; its own toString keeps the JSON shape the server parses. */
function toJson(vp: unknown): unknown {
  try {
    const s = String((vp as { toString(): string }).toString());
    if (s.startsWith("{")) return JSON.parse(s);
  } catch {}
  return JSON.parse(JSON.stringify(vp));
}

export function ProveClient({ badge }: { badge: string }) {
  const [st, setSt] = useState<State>({ s: "idle" });

  async function prove() {
    setSt({ s: "busy", line: "Looking for the Concordium Browser Wallet…" });
    let wallet;
    try {
      const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
      // Short wait: with no extension the page answers within about 1.5 s.
      wallet = await detectConcordiumProvider(1500);
    } catch {
      setSt({ s: "no-wallet" });
      return;
    }
    try {
      // Connect first: the wallet only answers proof requests from a site the user has connected.
      setSt({ s: "busy", line: "Approve the connection in your wallet…" });
      const w = wallet as unknown as { connect?: () => Promise<unknown>; requestAccounts?: () => Promise<unknown> };
      if (typeof w.connect === "function") await w.connect();
      else if (typeof w.requestAccounts === "function") await w.requestAccounts();
    } catch (e) {
      // Locked, or the connection was declined: its own plain message.
      setSt({ s: "error", message: walletErrorMessage(e) });
      return;
    }
    try {
      setSt({ s: "busy", line: "Getting a one-time challenge from Herald…" });
      const c = await fetch("/api/id/challenge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge }) });
      const cj = await readJson(c);
      if (!c.ok) throw new Error(cj.message ?? "Herald couldn't issue a challenge.");
      setSt({ s: "busy", line: "Approve the proof in your wallet. It shows only that a real, accountable person stands behind this badge." });
      let vp;
      try {
        vp = await wallet.requestVerifiablePresentation(cj.wallet.challenge, cj.wallet.statements);
      } catch (e) {
        // Locked, declined or no identity: its own plain message, not a generic failure.
        setSt({ s: "error", message: walletErrorMessage(e) });
        return;
      }
      setSt({ s: "busy", line: "Herald is checking the proof against the chain…" });
      const a = await fetch("/api/id/attest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ badge, nonce: cj.nonce, presentation: toJson(vp) }),
      });
      const aj = await readJson(a);
      if (!a.ok || !aj.attested) throw new Error(aj.message ?? "Herald didn't accept the proof.");
      setSt({ s: "done", statement: aj.statement, expiresAt: aj.expiresAt, blockHash: aj.blockHash });
    } catch (e) {
      setSt({ s: "error", message: e instanceof Error ? e.message : "Something went wrong. Try again." });
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={prove}
        disabled={st.s === "busy"}
        className="btn-press rounded-sm border border-border px-5 py-2.5 text-sm font-medium text-text hover:bg-surface-2 disabled:opacity-60"
      >
        Prove with Concordium Browser Wallet
      </button>
      <div className="mt-4 min-h-6" aria-live="polite" data-testid="prove-status">
        {st.s === "busy" ? <p className="text-sm">{st.line}</p> : null}
        {st.s === "error" ? <p className="text-sm text-no">{st.message}</p> : null}
        {st.s === "done" ? (
          <div className="rounded-lg border border-divider bg-surface p-4 text-sm">
            <p className="font-serif text-xl font-semibold text-ok">Proved</p>
            <p className="mt-1">
              Statement {st.statement}. Valid until {st.expiresAt.slice(0, 10)}. Checked at block <span className="font-mono">{st.blockHash.slice(0, 12)}…</span>
            </p>
          </div>
        ) : null}
        {st.s === "no-wallet" ? (
          <div className="rounded-lg border border-divider bg-surface p-4 text-sm">
            <p className="font-semibold">I can&apos;t find the Concordium Browser Wallet in this browser.</p>
            <p className="mt-1">
              Install it from the{" "}
              <a href={INSTALL} target="_blank" rel="noreferrer">
                Chrome Web Store
              </a>
              , add a testnet identity, then come back to this page.
            </p>
            <p className="mt-3">Or prove it from a terminal with the seed of the owner account:</p>
            <pre className="mt-1 overflow-x-auto rounded bg-surface-2 p-2 font-mono text-xs">
              pnpm id:attest -- --base https://useherald.vercel.app --badge {badge}
            </pre>
          </div>
        ) : null}
      </div>
    </div>
  );
}
