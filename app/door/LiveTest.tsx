"use client";

import { useRef, useState } from "react";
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
  const boxRef = useRef<HTMLElement>(null);

  async function start() {
    const t0 = performance.now();
    const ms = () => Math.round(performance.now() - t0);
    const set = (id: StepId, s: StepState) => setSteps((prev) => ({ ...prev, [id]: s }));
    setSteps({ ...initial(), badge: { status: "running" } });
    setError(null);
    setTotal(null);
    setRunning(true);
    // The button is docked at the bottom on phones: bring the steps into view as the run starts.
    boxRef.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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
              set("badge", { status: "ok", ms: ms(), result: `${passed.size - 1} free checks passed: registered, not revoked, card hash matches, a real person, over 18, birthday never shown, stands behind it.` });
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
              set("transfer", { status: "running", result: "Signing from the Badged visitor's own pre-funded testnet wallet…" });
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
    <section ref={boxRef} aria-labelledby="live-test-h" className="scroll-mt-4 border-t border-rule pt-10" data-testid="live-test">
      <p className="t-label text-text-muted">Live test</p>
      <h2 id="live-test-h" className="t-h2 mt-3">
        Run the live test
      </h2>
      <p className="mt-3 text-base leading-7 text-text-muted">One click, the whole paid path on Concordium testnet, from a pre-funded demo wallet. It pays 7 testnet CCD; Herald pays the fee.</p>
      {/* On phones this is the thumb-zone button: fixed 16px above the bottom safe area. From lg it sits inline. */}
      <div className="dock-fixed lg:mt-6">
        <button onClick={start} disabled={running} className="btn btn-primary btn-dock btn-press lg:w-auto lg:min-h-12">
          {running ? "Running…" : "Run live test"}
        </button>
      </div>
      <ol className="mt-6 border-t border-text" aria-live="polite">
        {STEPS.map((s, n) => {
          const st = steps[s.id];
          const word = st.status === "ok" ? "yes" : st.status === "fail" ? "no" : st.status === "running" ? "…" : String(n + 1).padStart(2, "0");
          return (
            <li key={s.id} className="grid grid-cols-[3rem_1fr] gap-3 border-b border-rule py-4" data-step={s.id} data-status={st.status}>
              <span className={`font-mono text-sm uppercase tracking-[0.06em] tnum ${st.status === "fail" ? "text-seal" : st.status === "ok" ? "text-text" : "text-text-muted"}`}>{word}</span>
              <div className="min-w-0">
                <p className="text-base leading-6">
                  {s.label}
                  {st.ms !== undefined ? <span className="ml-2 font-mono text-sm text-text-muted tnum">{(st.ms / 1000).toFixed(1)} s</span> : null}
                </p>
                {st.result ? <p className={`mt-1 text-base leading-6 break-words ${st.status === "fail" ? "text-seal" : "text-text-muted"}`}>{st.result}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="min-h-8 pt-3 text-base">
        {total !== null && !error ? <p className="text-text-muted tnum">Done in {(total / 1000).toFixed(1)} s.</p> : null}
        {error ? <p className="text-seal">{error}</p> : null}
      </div>
    </section>
  );
}
