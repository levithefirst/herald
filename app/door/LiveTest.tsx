"use client";

import { useState } from "react";
import { explorerAccount, explorerTx } from "@/lib/explorer";

type StepId = "badge" | "quote" | "transfer" | "access";
type StepState = { status: "waiting" | "running" | "ok" | "fail"; result?: React.ReactNode; ms?: number };

const STEPS: { id: StepId; label: string }[] = [
  { id: "badge", label: "Badge check" },
  { id: "quote", label: "402 Payment Required" },
  { id: "transfer", label: "Signed, sponsored 7 CCD transfer" },
  { id: "access", label: "Access granted" },
];

const initial = (): Record<StepId, StepState> => ({ badge: { status: "waiting" }, quote: { status: "waiting" }, transfer: { status: "waiting" }, access: { status: "waiting" } });

function short(s: string, n = 8) {
  return s.length > n * 2 ? `${s.slice(0, n)}…${s.slice(-4)}` : s;
}

/**
 * One click, the whole paid path, live on testnet: the Badged crawler's pre-funded demo wallet knocks, Herald runs the
 * badge checks, answers 402, the wallet signs a sponsored 7 CCD transfer, Herald settles it and lets it in.
 * Same /api/demo/run stream as the visitor tiles, with fresh: true so a stored pass never hides the payment.
 */
export function LiveTest() {
  const [steps, setSteps] = useState(initial);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);

  async function start() {
    const t0 = performance.now();
    const ms = () => Math.round(performance.now() - t0);
    const set = (id: StepId, s: StepState) => setSteps((prev) => ({ ...prev, [id]: s }));
    setSteps({ ...initial(), badge: { status: "running" } });
    setError(null);
    setTotal(null);
    setRunning(true);
    const passed = new Set<string>();
    let paidTx: string | null = null;
    try {
      const res = await fetch("/api/demo/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitor: "badged", fresh: true }) });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        setError(j.message ?? j.error ?? `The test couldn't start (HTTP ${res.status}).`);
        set("badge", { status: "fail", result: "Didn't start." });
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const line = buf.slice(0, i).split("\n").find((l) => l.startsWith("data: "));
          buf = buf.slice(i + 2);
          if (!line) continue;
          const msg = JSON.parse(line.slice(6));
          if (msg.type === "check") {
            const c = msg.check as { id: string; label: string; status: string; detail?: string; evidence?: Record<string, unknown> };
            if (c.status === "pass" && !paidTx) passed.add(c.id);
            if (c.status === "fail" && !passed.has("quote")) {
              const stepOf: StepId = c.id === "settle" || c.id === "payer" ? "transfer" : c.id === "payment" ? "quote" : "badge";
              set(stepOf, { status: "fail", result: c.detail ?? `${c.label} failed.`, ms: ms() });
            }
            if (c.id === "settle" && c.status === "pass" && typeof c.evidence?.txHash === "string") {
              paidTx = c.evidence.txHash;
              const fee = typeof c.evidence.sponsorFeeMicroCcd === "string" ? `${(Number(c.evidence.sponsorFeeMicroCcd) / 1e6).toFixed(2)} CCD fee paid by Herald's sponsor` : "fee paid by Herald's sponsor";
              set("transfer", {
                status: "ok",
                ms: ms(),
                result: (
                  <>
                    Finalized on chain, {fee}, 0 CCD by the agent. tx{" "}
                    <a href={explorerTx(paidTx).ccdexplorer} target="_blank" rel="noreferrer" className="font-mono">
                      {short(paidTx)}
                    </a>{" "}
                    (CCDExplorer)
                  </>
                ),
              });
              set("access", { status: "running" });
            }
          } else if (msg.type === "event") {
            const e = msg.event as { type: string; amount?: string; asset?: string; payTo?: string; feePayer?: string | null };
            if (e.type === "payment_required") {
              passed.add("quote");
              set("badge", { status: "ok", ms: ms(), result: `${passed.size - 1} free checks passed: registered, not revoked, card hash matches, a person stands behind it.` });
              set("quote", {
                status: "ok",
                ms: ms(),
                result: (
                  <>
                    Herald asks for {Number(e.amount) / 1e6} {e.asset} to{" "}
                    {e.payTo ? (
                      <a href={explorerAccount(e.payTo).ccdexplorer} target="_blank" rel="noreferrer" className="font-mono">
                        {short(e.payTo)}
                      </a>
                    ) : (
                      "the publisher"
                    )}
                    , fees sponsored by{" "}
                    {e.feePayer ? (
                      <a href={explorerAccount(e.feePayer).ccdexplorer} target="_blank" rel="noreferrer" className="font-mono">
                        {short(e.feePayer)}
                      </a>
                    ) : (
                      "Herald"
                    )}
                    .
                  </>
                ),
              });
            } else if (e.type === "paying") {
              set("transfer", { status: "running", result: "Signing from the Badged crawler's own pre-funded testnet wallet…" });
            }
          } else if (msg.type === "done") {
            const title = (msg.body?.data as { title?: string } | undefined)?.title;
            if (msg.status === 200 && paidTx) {
              set("access", { status: "ok", ms: ms(), result: `200 OK: "${title ?? "the article"}" delivered, plus a pass for 15 minutes or 50 reads.` });
            } else if (msg.status !== 200) {
              setSteps((prev) => {
                const next = { ...prev };
                for (const s of STEPS) if (next[s.id].status === "running" || next[s.id].status === "waiting") next[s.id] = { status: "fail", result: s.id === "access" ? `HTTP ${msg.status}: ${(msg.body?.reasons ?? []).join(" ") || "refused"}` : "Not reached." };
                return next;
              });
            }
            setTotal(ms());
          } else if (msg.type === "error") {
            setError(msg.message);
          }
        }
      }
    } catch {
      setError("The connection dropped. Try again.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <section aria-labelledby="live-test-h" className="mt-8 rounded-xl border border-seal bg-surface p-4 sm:p-6" data-testid="live-test">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="live-test-h" className="font-serif text-2xl font-semibold">
            Run the live test
          </h2>
          <p className="mt-1 text-sm text-text-2">One click, the whole paid path on Concordium testnet, from a pre-funded demo wallet. It pays 7 testnet CCD; Herald pays the fee.</p>
        </div>
        <button onClick={start} disabled={running} className="shrink-0 rounded-md bg-seal px-4 py-2.5 text-sm font-medium text-on-seal hover:bg-seal-hover disabled:opacity-60">
          {running ? "Running…" : "Run live test"}
        </button>
      </div>
      <ol className="mt-4 flex flex-col gap-3" aria-live="polite">
        {STEPS.map((s, n) => {
          const st = steps[s.id];
          const mark = st.status === "ok" ? "✓" : st.status === "fail" ? "✕" : st.status === "running" ? "…" : String(n + 1);
          const tone = st.status === "ok" ? "text-ok" : st.status === "fail" ? "text-no" : "text-text-2";
          return (
            <li key={s.id} className="flex gap-3" data-step={s.id} data-status={st.status}>
              <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-divider font-mono text-xs ${tone}`}>{mark}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {s.label}
                  {st.ms !== undefined ? <span className="ml-2 font-mono text-xs text-text-2">{(st.ms / 1000).toFixed(1)} s</span> : null}
                </p>
                {st.result ? <p className={`mt-0.5 text-sm break-words ${st.status === "fail" ? "text-no" : "text-text-2"}`}>{st.result}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      {total !== null && !error ? <p className="mt-3 text-xs text-text-2">Done in {(total / 1000).toFixed(1)} s.</p> : null}
      {error ? <p className="mt-3 text-sm text-no">{error}</p> : null}
    </section>
  );
}
