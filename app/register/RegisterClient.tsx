"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { connectWallet, runRegister, type PendingStore, type RegisterWallet } from "@/lib/registerflow";
import { explorerTx } from "@/lib/explorer";
import { DEFAULT_AGENT_NAME } from "@/lib/registertypes";

const INSTALL = "https://chromewebstore.google.com/detail/concordium-wallet/mnnkpffndmickbiakofclnpoiajlegmg";

type State = { s: "idle" } | { s: "busy"; line: string } | { s: "no-wallet" } | { s: "error"; message: string } | { s: "ready"; badge: string };

/** Remembers a just-sent first transaction across a reload, so pressing the button again can't register twice. */
const pending: PendingStore = {
  get(owner) {
    try {
      const v = JSON.parse(localStorage.getItem(`herald-reg-${owner}`) ?? "null");
      return v && typeof v.txHash === "string" && typeof v.at === "number" ? v : null;
    } catch {
      return null;
    }
  },
  set(owner, p) {
    try {
      if (p) localStorage.setItem(`herald-reg-${owner}`, JSON.stringify(p));
      else localStorage.removeItem(`herald-reg-${owner}`);
    } catch {}
  },
};

export function RegisterClient() {
  const router = useRouter();
  const [st, setSt] = useState<State>({ s: "idle" });
  const [name, setName] = useState(DEFAULT_AGENT_NAME);
  const [txs, setTxs] = useState<{ hash: string; what: string }[]>([]);

  async function go() {
    setTxs([]);
    setSt({ s: "busy", line: "Looking for the Concordium Browser Wallet…" });
    let wallet: RegisterWallet;
    try {
      const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
      wallet = (await detectConcordiumProvider(1500)) as unknown as RegisterWallet;
    } catch {
      setSt({ s: "no-wallet" });
      return;
    }
    setSt({ s: "busy", line: "Approve the connection in your wallet…" });
    const c = await connectWallet(wallet);
    if (!c.ok) {
      setSt({ s: "error", message: c.message });
      return;
    }
    const r = await runRegister({
      wallet,
      account: c.account,
      name,
      fetch: (...a) => fetch(...a),
      say: (line) => setSt({ s: "busy", line }),
      txSent: (hash, what) => setTxs((t) => [...t, { hash, what }]),
      pending,
    });
    if (r.s === "ready") {
      setSt({ s: "ready", badge: r.badge });
      router.push(`/prove/${encodeURIComponent(r.badge)}`);
    } else setSt(r);
  }

  const busy = st.s === "busy";
  return (
    <div className="mt-10 max-w-[34rem]">
      <label htmlFor="agent-name" className="t-label block text-text-muted">
        Name your agent
      </label>
      <input
        id="agent-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        disabled={busy}
        autoComplete="off"
        className="mt-2 min-h-12 w-full border border-border bg-surface px-3 text-base text-text"
      />
      <p className="mt-2 text-sm text-text-muted">2 to 40 letters, digits or spaces. It goes on your agent&apos;s public card.</p>
      <div className="mt-6">
        <button type="button" onClick={go} disabled={busy} className="btn btn-primary btn-press disabled:opacity-60">
          Connect wallet and register
        </button>
      </div>
      <div className="mt-6 min-h-6" aria-live="polite" data-testid="register-status">
        {st.s === "busy" ? <p className="text-base">{st.line}</p> : null}
        {st.s === "error" ? <p className="text-base text-seal">{st.message}</p> : null}
        {st.s === "ready" ? <p className="text-base">Done. Taking you to the prove page for your badge…</p> : null}
        {st.s === "no-wallet" ? (
          <div className="border border-rule p-5">
            <p className="text-lg font-medium">I can&apos;t find the Concordium Browser Wallet in this browser.</p>
            <p className="mt-2 text-base">
              Install it from the{" "}
              <a href={INSTALL} target="_blank" rel="noreferrer">
                Chrome Web Store
              </a>
              , add a testnet identity and account, get some testnet CCD for the fees, then come back to this page.
            </p>
          </div>
        ) : null}
        {txs.length ? (
          <ul className="mt-4 text-base" data-testid="register-txs">
            {txs.map((t) => (
              <li key={t.hash}>
                {t.what === "register" ? "Step 1 sent" : "Step 2 sent"}:{" "}
                <a href={explorerTx(t.hash).ccdexplorer} target="_blank" rel="noreferrer" className="t-mono break-all">
                  {t.hash.slice(0, 12)}…
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
