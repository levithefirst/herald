/**
 * The "Real AI agent": a language model with a Concordium wallet and a CCD budget researches Herald's payer binding.
 * Its tools are the same ones the local MCP door exposes: read the index, get a quote, pay and read.
 *
 * One honest label per run, decided only after the first model call:
 *  - the first model response arrives  → LIVE <provider label>; the run stays LIVE even if it fails later
 *  - every provider fails before that  → SCRIPTED (same tool sequence, fixed reasoning, real testnet knock and payment)
 * Nothing pays before the label is known: tools only run after a model response (LIVE) or inside the scripted run.
 * Every tool catches its own errors and hands the model a plain reason; no path, stack or env name ever leaves here.
 */
import { z } from "zod";
import { generateText, stepCountIs, tool, wrapLanguageModel } from "ai";
import { knockAndPay, parse402, type PayResult } from "./agentpay";
import type { Transport } from "./visitor";
import type { LoadedWallet } from "./wallet";
import type { PassKeeper } from "./visitor";

export const TASK = (budgetCcd: number) =>
  `Research how Herald's payer binding works. You have a budget of ${budgetCcd} CCD. Find the right article on The Herald Dispatch, check the price, pay only if it fits your budget, read it, and write a 3-sentence summary that ends with the explorer link of your payment.`;

// Two lines, so small local models can follow it.
const SYSTEM = `You are a research agent with a wallet. Use read_index, then quote, then pay_and_read only if the price fits your budget.
Finish with exactly three sentences and the explorer link if you paid.`;

export const MAX_STEPS = 6;

export type AgentEvent =
  | { type: "starting" }
  | { type: "mode"; mode: "live" | "scripted"; provider?: string; reason?: string }
  | { type: "thought"; text: string }
  | { type: "tool_call"; tool: string; input: unknown }
  | { type: "tool_result"; tool: string; output: unknown }
  | { type: "error"; message: string }
  /** How long each part took, so a slow run says which part ran long. */
  | { type: "timing"; part: "model" | "tool" | "summary"; name?: string; ms: number }
  /** source "tools": the model couldn't write it, so the line is built from the tool results (not an error). */
  | { type: "summary"; text: string; source?: "model" | "tools" };

export interface AgentTools {
  /** Where the agent keeps the pass its last payment bought (server-side), so the next run doesn't pay again. */
  passKeeper?: PassKeeper;
  readIndex: () => Promise<{ articles: { slug: string; title: string; summary: string; url: string }[]; price: { amountMicroCcd: string; asset: string } }>;
  door: (slug: string) => Transport;
  badge: string;
  wallet: LoadedWallet;
  sign?: Parameters<typeof knockAndPay>[0]["sign"];
}

/** What actually happened with the money, from the tool results only (never from the model's text). */
export type AgentOutcome = "paid" | "pass_reused" | "not_paid";

export interface AgentRun {
  /** "cancelled": the client went away before a label was shown; nothing ran after that, and nothing fell back. */
  mode: "live" | "scripted" | "cancelled";
  outcome: AgentOutcome;
  provider: string | null;
  offlineReason: string | null;
  summary: string;
  payment: PayResult | null;
  error: string | null;
}

type LanguageModel = Parameters<typeof generateText>[0]["model"];

/** A model to try, with the label shown on screen (e.g. "Mistral · mistral-small-latest"). */
export interface ProviderOption {
  label: string;
  model: LanguageModel;
  /** A second model for the tool-less summary call when the main one is busy (e.g. gemini-flash-lite-latest). */
  summaryFallback?: { label: string; model: LanguageModel };
}

/** Time budgets: the tool loop, each summary call, and the whole run (route maxDuration is 120 s). */
export const LOOP_BUDGET_MS = 60_000;
export const SUMMARY_BUDGET_MS = 20_000;
export const RUN_BUDGET_MS = 100_000;

const SUMMARY_SYSTEM = `You write a three-sentence summary of an article you just paid for. Use only the facts given. Do not invent links or numbers. End with the explorer link given.`;

/** The line used when no model could write the summary. It's a result, not an error. */
export function toolsSummaryLine(p: PayResult): string {
  const title = (p.content as { title?: string } | null)?.title;
  const what = title ? `read "${title}"` : "read the article";
  const price = p.priceMicroCcd ? `${Number(p.priceMicroCcd) / 1e6} CCD` : "the price";
  const money = p.paid ? `Paid ${price} and ${what}${p.explorer ? ` (tx ${p.explorer})` : ""}.` : `${passLine(p)} I ${what}.`;
  return `${money} The model was too busy to write its own summary, so this line comes from the tool results.`;
}

/**
 * One tool-less model call for the summary, grounded only in the tool results. No tools, so nothing more can be
 * paid. Retries once after a busy/timeout answer, then tries the fallback model, all inside the run's deadline.
 */
export async function writeSummary(
  p: ProviderOption,
  pay: PayResult,
  o: { onEvent: (e: AgentEvent) => void | Promise<void>; deadline: number; retryDelayMs?: number },
): Promise<{ text: string; source: "model" | "tools" }> {
  const c = (pay.content as { title?: string; text?: string } | null) ?? {};
  const facts = [
    `Article: ${c.title ?? "(untitled)"}`,
    pay.paid ? `You paid: ${pay.priceMicroCcd ? Number(pay.priceMicroCcd) / 1e6 : "?"} CCD` : "You paid nothing new: a pass you already held was reused.",
    `Explorer link: ${pay.explorer ?? "(none)"}`,
    `Article text:\n${(c.text ?? "").slice(0, 2500)}`,
  ].join("\n");
  const models = [{ label: p.label, model: p.model }, ...(p.summaryFallback ? [p.summaryFallback] : [])];
  for (const m of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = o.deadline - Date.now();
      if (left < 2000) return { text: toolsSummaryLine(pay), source: "tools" };
      const start = Date.now();
      try {
        const r = await generateText({ model: m.model, system: SUMMARY_SYSTEM, prompt: facts, maxRetries: 0, abortSignal: AbortSignal.timeout(Math.min(SUMMARY_BUDGET_MS, left)) });
        await o.onEvent({ type: "timing", part: "summary", name: m.label, ms: Date.now() - start });
        if (r.text.trim()) return { text: r.text.trim(), source: "model" };
        break;
      } catch (e) {
        await o.onEvent({ type: "timing", part: "summary", name: `${m.label} (failed: ${plainReason(e)})`, ms: Date.now() - start });
        const busy = isBusy(e) || /abort|timeout|timed out/i.test(e instanceof Error ? e.message : String(e));
        if (!busy || attempt === 1) break;
        await new Promise((r) => setTimeout(r, o.retryDelayMs ?? 2000));
      }
    }
  }
  return { text: toolsSummaryLine(pay), source: "tools" };
}

export function isBusy(e: unknown): boolean {
  const s = (e as { statusCode?: number })?.statusCode ?? (e as { status?: number })?.status;
  return s === 429 || s === 503 || /high demand|overloaded|rate limit|unavailable/i.test(e instanceof Error ? e.message : String(e));
}

/** Turns any error into a short plain reason. Never a path, stack, URL with secrets, or env name. */
export function plainReason(e: unknown): string {
  const s = (e as { statusCode?: number; status?: number })?.statusCode ?? (e as { status?: number })?.status;
  const m = e instanceof Error ? e.message : String(e);
  if (s === 401 || s === 403 || /unauthori[sz]ed|invalid api key|forbidden/i.test(m)) return "the model provider rejected the key";
  if (s === 402 || /billing|budget|payment required|quota/i.test(m)) return "the model provider has no budget on this account";
  if (s === 429 || /rate limit/i.test(m)) return "the model provider is rate limiting";
  if (s === 503 || /high demand|overloaded/i.test(m)) return "the model provider is overloaded right now";
  if (/abort|timeout|timed out/i.test(m)) return "the model took too long";
  if (/ECONNREFUSED|ENOTFOUND|fetch failed|network/i.test(m)) return "the model provider is unreachable";
  if (/ENOENT|EACCES|\/var\/task|node_modules/i.test(m)) return "a server file was missing";
  return s ? `the model provider answered ${s}` : "an unexpected error";
}

/** Scrubs anything that looks like a filesystem path, stack frame or env var name out of a message. */
export function scrub(s: string): string {
  return s
    .replace(/(\/[\w.@-]+){2,}/g, "[path]")
    .replace(/\bat .+\(.+\)/g, "")
    .replace(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]{2,}\b/g, "[setting]")
    .slice(0, 300);
}

async function safe<T>(fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn();
  } catch (e) {
    return { error: `That didn't work: ${plainReason(e)}.` };
  }
}

/** Why the run didn't pay, from the last tool result that stopped it. */
export type StopNote = { kind: "not_found"; slug: string } | { kind: "over_budget"; priceCcd: number | null } | { kind: "refused"; reasons: string[] } | { kind: "error"; message: string };

export interface ToolState {
  payment: PayResult | null;
  /** Aborted when the client disconnects: no quote or payment starts after that. */
  signal?: AbortSignal;
  slugs?: string[];
  note?: StopNote | null;
}

export function makeToolFns(t: AgentTools, budgetCcd: number, state: ToolState) {
  /** Known slugs, read once. Unknown slugs are refused in the tool, before any knock or payment. */
  const known = async () => {
    if (!state.slugs) state.slugs = (await t.readIndex()).articles.map((a) => a.slug);
    return state.slugs;
  };
  const cancelled = () => {
    if (!state.signal?.aborted) return null;
    state.note = { kind: "error", message: "the run was cancelled, so I stopped before paying." };
    return { error: "The run was cancelled. I stopped before any further quote or payment." };
  };
  const unknown = async (slug: string) => {
    const slugs = await known();
    if (slugs.includes(slug)) return null;
    state.note = { kind: "not_found", slug };
    return { status: 404, error: `unknown slug, pick one of: ${slugs.join(", ")}` };
  };
  return {
    readIndex: () =>
      safe(async () => {
        const i = await t.readIndex();
        state.slugs = i.articles.map((a) => a.slug);
        return { price: i.price, slugs: state.slugs, articles: i.articles.map((a) => ({ slug: a.slug, title: a.title, summary: a.summary })) };
      }),
    quote: (slug: string) =>
      safe(async () => {
        const c = cancelled();
        if (c) return c;
        const u = await unknown(slug);
        if (u) return u;
        const r = await t.door(slug)({ "x-agent-badge": t.badge });
        if (r.status === 404) {
          state.note = { kind: "not_found", slug };
          return { status: 404, error: `unknown slug, pick one of: ${(await known()).join(", ")}` };
        }
        if (r.status !== 402 && r.status !== 200) state.note = { kind: "refused", reasons: (r.body.reasons as string[] | undefined) ?? [`HTTP ${r.status}`] };
        if (r.status !== 402) return { status: r.status, reasons: (r.body.reasons as string[] | undefined) ?? [], note: r.status === 200 ? "Already admitted (a pass is active)." : "Refused before payment." };
        const a = parse402(r)?.accepts[0];
        return a ? { status: 402, priceCcd: a.asset === "CCD" ? Number(a.amount) / 1e6 : null, asset: a.asset, payTo: a.payTo, feesPaidBy: a.extra?.feePayer ?? null } : { status: 402, error: "The door sent no payment terms." };
      }),
    payAndRead: (slug: string, maxPriceCcd: number) =>
      safe(async () => {
        const stop = cancelled();
        if (stop) return stop;
        const u = await unknown(slug);
        if (u) return u;
        const cap = Math.min(maxPriceCcd, budgetCcd);
        const saved = t.passKeeper ? await t.passKeeper.get().catch(() => null) : null;
        const p = await knockAndPay({ transport: t.door(slug), badge: t.badge, wallet: t.wallet, maxMicroCcd: BigInt(Math.round(cap * 1e6)), sign: t.sign, pass: saved });
        if (t.passKeeper) {
          if (p.passRefused) await t.passKeeper.clear().catch(() => {});
          if (p.paid && p.pass) await t.passKeeper.set(p.pass, p.passExpiresAt ?? null).catch(() => {});
        }
        if (p.paid || p.status === 200) state.payment = p;
        else if (p.status === 404) state.note = { kind: "not_found", slug };
        else if (p.refusedPrice) state.note = { kind: "over_budget", priceCcd: p.priceMicroCcd ? Number(p.priceMicroCcd) / 1e6 : null };
        else state.note = { kind: "refused", reasons: p.reasons.length ? p.reasons : [`HTTP ${p.status}`] };
        const c = p.content as { title?: string; text?: string } | null;
        return { ...paidSummary(p), title: c?.title ?? null, text: c?.text ?? null };
      }),
  };
}

export function outcomeOf(p: PayResult | null): AgentOutcome {
  if (!p) return "not_paid";
  if (p.paid) return "paid";
  return p.status === 200 ? "pass_reused" : "not_paid";
}

/** The plain "I didn't pay" line, built from the tool results. */
export function notPaidLine(note: StopNote | null | undefined, budgetCcd: number): string {
  if (!note) return "I didn't pay: I didn't get as far as paying.";
  if (note.kind === "not_found") return `I didn't pay: the article I asked for ("${note.slug}") doesn't exist (404).`;
  if (note.kind === "over_budget") return `I didn't pay: the price${note.priceCcd !== null ? ` (${note.priceCcd} CCD)` : ""} was over my budget of ${budgetCcd} CCD.`;
  if (note.kind === "refused") return `I didn't pay: the door refused me (${note.reasons.join(" ")}).`;
  return `I didn't pay: ${note.message}`;
}

const EXPLORER_LINK = /https?:\/\/(?:[\w-]+\.)*(?:ccdexplorer\.io|ccdscan\.io)\/\S*/gi;

/**
 * Checks the model's summary against what the tools returned. No payment in the results: the summary is replaced
 * with a plain line. A payment: any explorer link that isn't the real one is cut, and the real one is added if missing.
 */
export function honestSummary(text: string, state: ToolState, budgetCcd: number): { summary: string; outcome: AgentOutcome } {
  const outcome = outcomeOf(state.payment);
  if (outcome === "not_paid") return { summary: `${notPaidLine(state.note, budgetCcd)} No money moved.`, outcome };
  const real = state.payment!.explorer;
  let summary = text.replace(EXPLORER_LINK, (m) => (real && m.replace(/[).,]+$/, "") === real ? m : "")).replace(/\s{2,}/g, " ").trim();
  if (outcome === "pass_reused") {
    // Say it plainly, and link the tx that bought the pass.
    if (!summary.includes("Pass reused, no new payment")) {
      // The pass line carries the link, so drop a bare copy of it from the model's text first.
      if (real) summary = summary.split(real).join("").replace(/\s+([).,])/g, "$1").replace(/\s{2,}/g, " ").trim();
      summary = `${summary ? `${summary} ` : ""}${passLine(state.payment!)}`;
    }
  } else if (real && !summary.includes(real)) summary = `${summary ? `${summary} ` : ""}Payment: ${real}`;
  return { summary, outcome };
}

/** "Pass reused, no new payment (bought in tx <link>)." for a pass-reuse result. */
export function passLine(p: PayResult): string {
  return `Pass reused, no new payment (bought in tx ${p.explorer ?? p.boughtInTx ?? "an earlier run"}).`;
}

function paidSummary(p: PayResult | null) {
  if (!p) return null;
  const base = { status: p.status, paid: p.paid, priceCcd: p.priceMicroCcd ? Number(p.priceMicroCcd) / 1e6 : null, txHash: p.txHash, explorer: p.explorer, reasons: p.reasons };
  return p.via === "pass" && p.status === 200 ? { ...base, via: "pass", boughtInTx: p.boughtInTx ?? null, note: passLine(p) } : base;
}

class FirstCallFailed extends Error {
  constructor(readonly cause: unknown) {
    super("first model call failed");
  }
}

/**
 * Runs one provider. The LIVE label is emitted after the first model response and before any tool runs.
 * If the first call fails, throws FirstCallFailed (caller tries the next provider or goes SCRIPTED).
 */
export async function runLive(t: AgentTools, p: ProviderOption, o: { budgetCcd: number; onEvent: (e: AgentEvent) => void | Promise<void>; state: ToolState & { live: boolean }; retryDelayMs?: number }): Promise<AgentRun> {
  const runStart = Date.now();
  const deadline = runStart + RUN_BUDGET_MS;
  const fns = makeToolFns(t, o.budgetCcd, o.state);
  const timed = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const start = Date.now();
    try {
      return await fn();
    } finally {
      await o.onEvent({ type: "timing", part: "tool", name, ms: Date.now() - start });
    }
  };
  // Wrong picks in a row: a call to a tool that doesn't exist, or a quote / pay_and_read for a slug that 404s.
  let wrongTools = 0;
  const model = wrapLanguageModel({
    model: p.model as Parameters<typeof wrapLanguageModel>[0]["model"],
    middleware: {
      specificationVersion: "v4",
      wrapGenerate: async ({ doGenerate }) => {
        const start = Date.now();
        try {
          const r = await doGenerate();
          await o.onEvent({ type: "timing", part: "model", name: p.label, ms: Date.now() - start });
          if (!o.state.live) {
            o.state.live = true;
            await o.onEvent({ type: "mode", mode: "live", provider: p.label });
          }
          return r;
        } catch (e) {
          if (!o.state.live) throw new FirstCallFailed(e);
          throw e;
        }
      },
    } as Parameters<typeof wrapLanguageModel>[0]["middleware"],
  });
  const tools = {
    read_index: tool({ description: "List the articles, their slugs and the price. Call this first.", inputSchema: z.object({}).passthrough(), execute: async () => timed("read_index", () => fns.readIndex()) }),
    quote: tool({ description: "Price of one article. slug must be one of the slugs read_index returned.", inputSchema: z.object({ slug: z.string().min(1).max(64) }), execute: async ({ slug }) => timed("quote", () => fns.quote(slug)) }),
    pay_and_read: tool({
      description: "Pay for one article (max_price_ccd caps it) and read it. slug must be one of the slugs read_index returned.",
      inputSchema: z.object({ slug: z.string().min(1).max(64), max_price_ccd: z.coerce.number().positive() }),
      execute: async ({ slug, max_price_ccd }) => timed("pay_and_read", () => fns.payAndRead(slug, max_price_ccd)),
    }),
  };
  try {
    const r = await generateText({
      model,
      system: SYSTEM,
      prompt: TASK(o.budgetCcd),
      tools,
      // The loop ends as soon as the article is paid for (or read on a pass); the summary is its own call.
      stopWhen: [stepCountIs(MAX_STEPS), () => wrongTools >= 2, () => outcomeOf(o.state.payment) !== "not_paid"],
      maxRetries: 0,
      abortSignal: o.state.signal ? AbortSignal.any([AbortSignal.timeout(LOOP_BUDGET_MS), o.state.signal]) : AbortSignal.timeout(LOOP_BUDGET_MS),
      onStepFinish: async (step) => {
        if (step.text) await o.onEvent({ type: "thought", text: step.text.slice(0, 600) });
        for (const c of step.toolCalls) await o.onEvent({ type: "tool_call", tool: c.toolName, input: c.input });
        for (const res of step.toolResults) {
          const out = res.output as Record<string, unknown>;
          await o.onEvent({ type: "tool_result", tool: res.toolName, output: res.toolName === "pay_and_read" ? { ...out, text: typeof out.text === "string" ? `${out.text.slice(0, 160)}…` : null } : out });
        }
        const bad = (step.content ?? []).filter((c: { type: string }) => c.type === "tool-error").length;
        const notFound = step.toolResults.filter((res) => (res.toolName === "quote" || res.toolName === "pay_and_read") && (res.output as { status?: number })?.status === 404).length;
        const good = step.toolResults.length - notFound;
        if (bad + notFound === 0 && good > 0) wrongTools = 0;
        else wrongTools += bad + notFound;
      },
    });
    let summary = r.text.trim();
    const outcome = outcomeOf(o.state.payment);
    if (outcome === "not_paid") {
      // Whatever the model wrote, the money line comes from the tool results.
      summary =
        wrongTools >= 2
          ? `The model got lost (two wrong picks in a row${o.state.note?.kind === "not_found" ? `, last "${o.state.note.slug}", which doesn't exist` : ""}), so I stopped without paying. No money moved.`
          : honestSummary(summary, o.state, o.budgetCcd).summary;
    } else {
      return await finishPaid(p, o, deadline);
    }
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "live", outcome, provider: p.label, offlineReason: null, summary, payment: o.state.payment, error: null };
  } catch (e) {
    if (e instanceof FirstCallFailed || (!o.state.live && (e as { cause?: unknown })?.cause instanceof FirstCallFailed)) throw e instanceof FirstCallFailed ? e : (e as { cause: FirstCallFailed }).cause;
    if (!o.state.live) throw new FirstCallFailed(e);
    // Paid already: the loop's failure doesn't matter, the summary is its own (tool-less) call.
    if (o.state.payment && outcomeOf(o.state.payment) !== "not_paid") return await finishPaid(p, o, deadline);
    // LIVE already shown: stay LIVE, report the error honestly, never switch label, never pay twice.
    const reason = plainReason(e);
    await o.onEvent({ type: "error", message: `The live model failed mid-run: ${reason}.` });
    const summary = o.state.payment
      ? `The live agent paid and read the article, then the model failed before writing its summary (${reason}). Payment: ${o.state.payment.explorer ?? "pass reused"}`
      : `The live model failed before paying (${reason}). No money moved.`;
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "live", outcome: outcomeOf(o.state.payment), provider: p.label, offlineReason: null, summary, payment: o.state.payment, error: reason };
  }
}

/** After a payment (or pass reuse): one tool-less summary call, then the honest money line from the tool results. */
async function finishPaid(p: ProviderOption, o: { budgetCcd: number; onEvent: (e: AgentEvent) => void | Promise<void>; state: ToolState; retryDelayMs?: number }, deadline: number): Promise<AgentRun> {
  const pay = o.state.payment!;
  const w = await writeSummary(p, pay, { onEvent: o.onEvent, deadline, retryDelayMs: o.retryDelayMs });
  const { summary, outcome } = w.source === "model" ? honestSummary(w.text, o.state, o.budgetCcd) : { summary: w.text, outcome: outcomeOf(pay) };
  await o.onEvent({ type: "summary", text: summary, source: w.source });
  return { mode: "live", outcome, provider: p.label, offlineReason: null, summary, payment: pay, error: null };
}

/** Same tool sequence with fixed reasoning text. Real knock, real payment. Labelled SCRIPTED. */
export async function runScripted(t: AgentTools, o: { budgetCcd: number; reason: string; onEvent: (e: AgentEvent) => void | Promise<void>; signal?: AbortSignal }): Promise<AgentRun> {
  const state: ToolState = { payment: null, signal: o.signal };
  const fns = makeToolFns(t, o.budgetCcd, state);
  await o.onEvent({ type: "mode", mode: "scripted", reason: o.reason });
  const done = async (summary: string, error: string | null = null): Promise<AgentRun> => {
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "scripted", outcome: outcomeOf(state.payment), provider: null, offlineReason: o.reason, summary, payment: state.payment, error };
  };
  await o.onEvent({ type: "thought", text: "SCRIPTED: I need the article about the payer binding. Reading the index first." });
  await o.onEvent({ type: "tool_call", tool: "read_index", input: {} });
  const idx = await fns.readIndex();
  await o.onEvent({ type: "tool_result", tool: "read_index", output: idx });
  if ("error" in idx) return done(`SCRIPTED: I couldn't read the index (${idx.error}). No money moved.`, idx.error);
  const target = idx.articles.find((a) => a.slug === "payer-binding") ?? idx.articles[0];
  if (!target) return done("SCRIPTED: The index was empty. No money moved.");
  await o.onEvent({ type: "thought", text: `SCRIPTED: "${target.title}" matches. Asking what it costs.` });
  await o.onEvent({ type: "tool_call", tool: "quote", input: { slug: target.slug } });
  const q = (await fns.quote(target.slug)) as { status?: number; priceCcd?: number | null; error?: string; reasons?: string[] };
  await o.onEvent({ type: "tool_result", tool: "quote", output: q });
  if (q.error) return done(`SCRIPTED: The quote didn't work (${q.error}). No money moved.`, q.error);
  if (q.status === 402 && (q.priceCcd ?? Infinity) > o.budgetCcd) {
    return done(`SCRIPTED: The article costs ${q.priceCcd} CCD, which is above my budget of ${o.budgetCcd} CCD, so I didn't pay. Herald quoted the price up front with a 402. No money moved.`);
  }
  if (q.status !== 402 && q.status !== 200) return done(`SCRIPTED: The door refused me (${(q.reasons ?? []).join(" ") || `HTTP ${q.status}`}). No money moved.`);
  await o.onEvent({ type: "thought", text: `SCRIPTED: ${q.priceCcd ?? "?"} CCD fits my budget of ${o.budgetCcd} CCD. Paying from my own wallet.` });
  await o.onEvent({ type: "tool_call", tool: "pay_and_read", input: { slug: target.slug, max_price_ccd: o.budgetCcd } });
  const p = (await fns.payAndRead(target.slug, o.budgetCcd)) as { status?: number; priceCcd?: number | null; explorer?: string | null; reasons?: string[]; error?: string; text?: string | null };
  await o.onEvent({ type: "tool_result", tool: "pay_and_read", output: { ...p, text: p.text ? `${p.text.slice(0, 160)}…` : null } });
  if (p.error) return done(`SCRIPTED: Paying didn't work (${p.error}).`, p.error);
  return done(
    p.status === 200
      ? `SCRIPTED: Herald only settles a payment signed by the wallet the badge's owner registered on chain, so a copied badge passes the free checks and is refused at the till. The facilitator verifies the payer's signature against its on-chain keys and Herald checks it three times, the last right before settlement. I paid ${p.priceCcd ?? "?"} CCD with zero fees: ${p.explorer ?? "(no new payment, pass reused)"}`
      : `SCRIPTED: The door refused me (${(p.reasons ?? []).join(" ") || `HTTP ${p.status}`}). No money moved.`,
  );
}

/**
 * Tries each provider in order. SCRIPTED only when every provider fails before its first response (so nothing paid).
 * Never throws: any unexpected error ends the run with a plain message.
 */
export async function runAgent(
  t: AgentTools,
  o: { budgetCcd: number; providers: ProviderOption[]; noProviderReason?: string; onEvent: (e: AgentEvent) => void | Promise<void>; retryDelayMs?: number; signal?: AbortSignal },
): Promise<AgentRun> {
  await o.onEvent({ type: "starting" });
  const reasons: string[] = [];
  const cancelledRun = (): AgentRun => ({ mode: "cancelled", outcome: "not_paid", provider: null, offlineReason: null, summary: "The run was cancelled before the agent started. Nothing was paid.", payment: null, error: "cancelled" });
  try {
    for (const p of o.providers) {
      // A busy free tier (429/503) gets one retry after 2 s. Nothing has been paid yet, so retrying is safe.
      for (let attempt = 0; attempt < 2; attempt++) {
        if (o.signal?.aborted) return cancelledRun();
        const state: ToolState & { live: boolean } = { payment: null, live: false, signal: o.signal };
        try {
          return await runLive(t, p, { budgetCcd: o.budgetCcd, onEvent: o.onEvent, state, retryDelayMs: o.retryDelayMs });
        } catch (e) {
          if (!(e instanceof FirstCallFailed)) throw e;
          // A cut-off run never turns into a SCRIPTED (paying) run.
          if (o.signal?.aborted) return cancelledRun();
          if (attempt === 0 && isBusy(e.cause)) {
            await new Promise((r) => setTimeout(r, o.retryDelayMs ?? 2000));
            continue;
          }
          reasons.push(`${p.label}: ${plainReason(e.cause)}`);
          break;
        }
      }
    }
    const reason = o.providers.length ? `live model unavailable (${reasons.join("; ")})` : (o.noProviderReason ?? "live model unavailable (no model is configured on this deployment)");
    if (o.signal?.aborted) return cancelledRun();
    return await runScripted(t, { budgetCcd: o.budgetCcd, reason, onEvent: o.onEvent, signal: o.signal });
  } catch (e) {
    const message = `The agent stopped: ${plainReason(e)}.`;
    await o.onEvent({ type: "error", message });
    return { mode: reasons.length || !o.providers.length ? "scripted" : "live", outcome: "not_paid", provider: null, offlineReason: null, summary: message, payment: null, error: message };
  }
}
