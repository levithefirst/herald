"use client";
import Link from "next/link";
import { useState } from "react";
import { mismatchMessage } from "@/lib/proveowner";
import { runProve, type ProveResult, type Wallet } from "@/lib/proveflow";
import { VerdictStage } from "@/components/VerdictStage";
import { linesFromChecks } from "@/lib/verdictlines";

const INSTALL = "https://chromewebstore.google.com/detail/concordium-wallet/mnnkpffndmickbiakofclnpoiajlegmg";

type State = { s: "idle" } | { s: "busy"; line: string } | { s: "no-wallet" } | ProveResult;

export function ProveClient({ badge }: { badge: string }) {
  const [st, setSt] = useState<State>({ s: "idle" });

  async function prove() {
    setSt({ s: "busy", line: "Looking for the Concordium Browser Wallet…" });
    let wallet: Wallet;
    try {
      const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
      // Short wait: with no extension the page answers within about 1.5 s.
      wallet = (await detectConcordiumProvider(1500)) as unknown as Wallet;
    } catch {
      setSt({ s: "no-wallet" });
      return;
    }
    const r = await runProve({ wallet, badge, fetch: (...a) => fetch(...a), say: (line) => setSt({ s: "busy", line }) });
    setSt(r);
  }

  return (
    <div className="mt-8">
      <button type="button" onClick={prove} disabled={st.s === "busy"} className="btn btn-primary btn-press disabled:opacity-60">
        Prove with Concordium Browser Wallet
      </button>
      <div className="mt-6 min-h-6" aria-live="polite" data-testid="prove-status">
        {st.s === "busy" ? <p className="text-base">{st.line}</p> : null}
        {st.s === "error" ? <p className="text-base text-seal">{st.message}</p> : null}
        {st.s === "mismatch" ? (
          <div className="border border-text p-5" data-testid="owner-mismatch">
            <p className="text-lg">{mismatchMessage(st.owner, st.connected)}</p>
            <p className="mt-3 text-base text-text-muted">
              If you own that account, switch to it in the wallet and press the button again. If this isn&apos;t your badge, you can register a badge for the account you have connected.
            </p>
            <p className="mt-4">
              <Link href="/register" className="btn btn-ghost">
                Register a badge for your account
              </Link>
            </p>
          </div>
        ) : null}
        {st.s === "done" ? (
          <div data-testid="prove-done">
            <VerdictStage
              label="LIVE"
              who="Your badge, after your proof"
              lines={linesFromChecks(st.d.checks)}
              verdict={st.d.verdict}
              animate
              runKey={`proved-${st.d.blockHash}`}
              note={
                st.d.verdict === "admitted" ? (
                  <>Every free check passes, so this badge would now be asked to pay at the door. Nothing was paid here.</>
                ) : st.d.reasons.length ? (
                  <>{st.d.reasons.join(" ")}</>
                ) : (
                  <>Your proof was accepted. The free checks didn&apos;t finish, so I can&apos;t show the verdict right now.</>
                )
              }
            />
            <p className="t-mono mt-4 text-text-muted">
              Statement {st.d.statement}. Valid until {st.d.expiresAt.slice(0, 10)}. Checked at block{" "}
              <a href={`https://ccdexplorer.io/testnet/block/${st.d.blockHash}`} target="_blank" rel="noreferrer" className="break-all">
                {st.d.blockHash.slice(0, 12)}…
              </a>
            </p>
          </div>
        ) : null}
        {st.s === "no-wallet" ? (
          <div className="border border-rule p-5">
            <p className="text-lg font-medium">I can&apos;t find the Concordium Browser Wallet in this browser.</p>
            <p className="mt-2 text-base">
              Install it from the{" "}
              <a href={INSTALL} target="_blank" rel="noreferrer">
                Chrome Web Store
              </a>
              , add a testnet identity, then come back to this page.
            </p>
            <p className="mt-4 text-base">Or prove it from a terminal with the seed of the owner account:</p>
            <pre className="code mt-2">pnpm id:attest -- --base https://useherald.vercel.app --badge {badge}</pre>
          </div>
        ) : null}
      </div>
    </div>
  );
}
