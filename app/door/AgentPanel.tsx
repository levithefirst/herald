"use client";

import { useState } from "react";
import type { Check } from "@/lib/badge";
import { CheckList } from "@/components/CheckList";
import { runLabel } from "@/components/RunLabel";

type AgentEvent =
  | { type: "starting" }
  | { type: "error"; message: string }
  | { type: "mode"; mode: "live" | "scripted"; provider?: string; reason?: string }
  | { type: "thought"; text: string }
  | { type: "tool_call"; tool: string; input: unknown }
  | { type: "tool_result"; tool: string; output: unknown }
  | { type: "timing"; part: "model" | "tool" | "summary"; name?: string; ms: number }
  | { type: "summary"; text: string; source?: "model" | "tools" };

type Run = {
  mode: "live" | "scripted";
  provider: string | null;
  error?: string | null;
  offlineReason: string | null;
  summary: string;
  payment: { status: number; paid: boolean; via: string; priceMicroCcd: string | null; txHash: string | null; explorer: string | null; reasons: string[] } | null;
};

type ReplayRow = { at: string; verdict: string; reasons: string[]; explorerUrl: string | null; source: string } | null;

export function AgentPanel({ ready, liveModel, replay, passLive = false, price }: { ready: boolean; liveModel: boolean; replay?: boolean; passLive?: boolean; price?: string }) {
  const [last, setLast] = useState<ReplayRow | undefined>(undefined);
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadReplay() {
    try {
      const d = (await (await fetch("/api/demo/last?visitor=llm", { cache: "no-store" })).json()) as { last: ReplayRow };
      setLast(d.last ?? null);
    } catch {
      setLast(null);
    }
  }

  async function start() {
    if (replay) {
      void loadReplay();
      return;
    }
    setEvents([]);
    setChecks([]);
    setRun(null);
    setError(null);
    if (!ready) {
      setError("The AI agent isn't set up on this deployment yet: its testnet wallet or badge is missing.");
      return;
    }
    setRunning(true);
    try {
      const res = await fetch("/api/demo/llm", { method: "POST" });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { message?: string };
        setError(j.message ?? `The agent couldn't start (HTTP ${res.status}).`);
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
          if (msg.type === "agent") setEvents((e) => [...e, msg.event as AgentEvent]);
          else if (msg.type === "check") {
            const c = msg.check as Check;
            setChecks((p) => [...p.filter((x) => x.step !== c.step), c].sort((a, b) => a.step - b.step));
          } else if (msg.type === "done") setRun(msg.run as Run);
          else if (msg.type === "error") setError(msg.message);
        }
      }
    } catch {
      setError("The connection dropped. Try again.");
    } finally {
      setRunning(false);
    }
  }

  const mode = events.find((e) => e.type === "mode") as Extract<AgentEvent, { type: "mode" }> | undefined;
  const started = events.some((e) => e.type === "starting");
  const errors = events.filter((e) => e.type === "error") as Extract<AgentEvent, { type: "error" }>[];
  // Where the time went: model turns, tools (knock, pay, settle), and the summary call.
  const timing = events.filter((e) => e.type === "timing") as Extract<AgentEvent, { type: "timing" }>[];
  const secs = (part: string) => timing.filter((t) => t.part === part).reduce((a, t) => a + t.ms, 0) / 1000;

  return (
    <section aria-labelledby="agent-h" className="mt-6 rounded-xl border border-divider bg-surface p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="agent-h" className="font-serif text-xl font-semibold">
            Real AI agent
          </h2>
          <p className="mt-1 text-sm text-text-2">
            A model with a wallet and a budget researches the payer binding, decides whether the price fits, pays through the MCP door and summarizes. {liveModel ? "It tries the configured model first; if that call fails before anything is paid, it runs the labelled scripted version." : "No model is configured on this deployment, so it runs the labelled scripted version."}
          </p>
        </div>
        <button onClick={start} disabled={running} className="shrink-0 btn-press rounded-full bg-seal px-5 py-2.5 text-sm font-medium text-on-seal hover:bg-seal-hover disabled:opacity-60">
          {running ? "Running…" : runLabel({ replay: !!replay, kind: "pays", passLive, price })}
        </button>
      </div>

      {replay ? (
        <div className="mt-4 rounded-md border border-warn px-3 py-2 text-sm">
          <p className="text-warn">
            <strong>REPLAY</strong>
            {last ? ` · ${last.source === "demo:llm-scripted" ? "SCRIPTED" : "LIVE"} · last real run, ${new Date(last.at).toUTCString().slice(5, 22)} UTC` : ""}
          </p>
          {last === undefined ? <p className="mt-1 text-text-2">Press Show last run to load the last real run.</p> : null}
          {last === null ? <p className="mt-1 text-text-2">No agent run on the current door yet.</p> : null}
          {last ? (
            <>
              <p className="mt-1">{last.reasons.join(" ") || (last.verdict === "admitted" ? "Admitted." : "Refused.")}</p>
              {last.explorerUrl ? (
                <a href={last.explorerUrl} target="_blank" rel="noreferrer">
                  Payment on CCDExplorer
                </a>
              ) : null}
            </>
          ) : null}
        </div>
      ) : mode?.mode === "scripted" ? (
        <p className="mt-4 rounded-md border border-warn px-3 py-2 text-sm text-warn">
          <strong>SCRIPTED:</strong> {mode.reason}. Same tools, fixed reasoning, real testnet knock and payment.
        </p>
      ) : mode?.mode === "live" ? (
        <p className="mt-4 text-sm text-ok">
          <strong>LIVE:</strong> {mode.provider} is choosing the tools.
        </p>
      ) : started || running ? (
        <p className="mt-4 text-sm text-text-2">Starting the agent…</p>
      ) : null}
      {errors.map((e, i) => (
        <p key={i} className="mt-2 text-sm text-no">
          {e.message}
        </p>
      ))}

      {events.length ? (
        <ol className="mt-4 flex flex-col gap-2 text-sm" aria-live="polite">
          {events
            .filter((e) => e.type === "thought" || e.type === "tool_call" || e.type === "tool_result")
            .map((e, i) => (
              <li key={i} className="check-in">
                {e.type === "thought" ? (
                  <p className="text-text-2">{e.text}</p>
                ) : e.type === "tool_call" ? (
                  <p className="font-mono text-xs">
                    → {e.tool}({JSON.stringify(e.input)})
                  </p>
                ) : e.type === "tool_result" ? (
                  <p className="font-mono text-xs break-all text-text-2">
                    ← {e.tool}: {JSON.stringify(e.output).slice(0, 240)}
                  </p>
                ) : null}
              </li>
            ))}
        </ol>
      ) : null}

      {run ? (
        <div className="mt-4 border-t border-divider pt-4">
          <p className="text-base">{run.summary}</p>
          {timing.length ? (
            <p className="mt-1 text-xs text-text-2" data-testid="agent-timing">
              Time: model {secs("model").toFixed(1)} s · tools {secs("tool").toFixed(1)} s · summary {secs("summary").toFixed(1)} s
            </p>
          ) : null}
          {run.payment?.priceMicroCcd ? (
            <p className="mt-2 text-sm text-text-2">
              Paid {Number(run.payment.priceMicroCcd) / 1e6} testnet CCD, zero fees.{" "}
              {run.payment.explorer ? (
                <a href={run.payment.explorer} target="_blank" rel="noreferrer">
                  CCDExplorer
                </a>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-no">{error}</p> : null}
      {checks.length ? (
        <div className="mt-4 border-t border-divider pt-4">
          <CheckList checks={checks} compact />
        </div>
      ) : null}
    </section>
  );
}
