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
  | { type: "summary"; text: string };

export interface AgentTools {
  readIndex: () => Promise<{ articles: { slug: string; title: string; summary: string; url: string }[]; price: { amountMicroCcd: string; asset: string } }>;
  door: (slug: string) => Transport;
  badge: string;
  wallet: LoadedWallet;
  sign?: Parameters<typeof knockAndPay>[0]["sign"];
}

export interface AgentRun {
  mode: "live" | "scripted";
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

export function makeToolFns(t: AgentTools, budgetCcd: number, state: { payment: PayResult | null }) {
  return {
    readIndex: () =>
      safe(async () => {
        const i = await t.readIndex();
        return { price: i.price, articles: i.articles.map((a) => ({ slug: a.slug, title: a.title, summary: a.summary })) };
      }),
    quote: (slug: string) =>
      safe(async () => {
        const r = await t.door(slug)({ "x-agent-badge": t.badge });
        if (r.status !== 402) return { status: r.status, reasons: (r.body.reasons as string[] | undefined) ?? [], note: r.status === 200 ? "Already admitted (a pass is active)." : "Refused before payment." };
        const a = parse402(r)?.accepts[0];
        return a ? { status: 402, priceCcd: a.asset === "CCD" ? Number(a.amount) / 1e6 : null, asset: a.asset, payTo: a.payTo, feesPaidBy: a.extra?.feePayer ?? null } : { status: 402, error: "The door sent no payment terms." };
      }),
    payAndRead: (slug: string, maxPriceCcd: number) =>
      safe(async () => {
        const cap = Math.min(maxPriceCcd, budgetCcd);
        const p = await knockAndPay({ transport: t.door(slug), badge: t.badge, wallet: t.wallet, maxMicroCcd: BigInt(Math.round(cap * 1e6)), sign: t.sign });
        if (p.paid || p.status === 200) state.payment = p;
        const c = p.content as { title?: string; text?: string } | null;
        return { ...paidSummary(p), title: c?.title ?? null, text: c?.text ?? null };
      }),
  };
}

function paidSummary(p: PayResult | null) {
  return p ? { status: p.status, paid: p.paid, priceCcd: p.priceMicroCcd ? Number(p.priceMicroCcd) / 1e6 : null, txHash: p.txHash, explorer: p.explorer, reasons: p.reasons } : null;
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
export async function runLive(t: AgentTools, p: ProviderOption, o: { budgetCcd: number; onEvent: (e: AgentEvent) => void | Promise<void>; state: { payment: PayResult | null; live: boolean } }): Promise<AgentRun> {
  const fns = makeToolFns(t, o.budgetCcd, o.state);
  let wrongTools = 0;
  const model = wrapLanguageModel({
    model: p.model as Parameters<typeof wrapLanguageModel>[0]["model"],
    middleware: {
      specificationVersion: "v4",
      wrapGenerate: async ({ doGenerate }) => {
        try {
          const r = await doGenerate();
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
    read_index: tool({ description: "List the articles and the price.", inputSchema: z.object({}).passthrough(), execute: async () => fns.readIndex() }),
    quote: tool({ description: "Price of one article, by slug.", inputSchema: z.object({ slug: z.string().min(1).max(64) }), execute: async ({ slug }) => fns.quote(slug) }),
    pay_and_read: tool({
      description: "Pay for one article (max_price_ccd caps it) and read it.",
      inputSchema: z.object({ slug: z.string().min(1).max(64), max_price_ccd: z.coerce.number().positive() }),
      execute: async ({ slug, max_price_ccd }) => fns.payAndRead(slug, max_price_ccd),
    }),
  };
  try {
    const r = await generateText({
      model,
      system: SYSTEM,
      prompt: TASK(o.budgetCcd),
      tools,
      stopWhen: [stepCountIs(MAX_STEPS), () => wrongTools >= 2],
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(75_000),
      onStepFinish: async (step) => {
        if (step.text) await o.onEvent({ type: "thought", text: step.text.slice(0, 600) });
        for (const c of step.toolCalls) await o.onEvent({ type: "tool_call", tool: c.toolName, input: c.input });
        for (const res of step.toolResults) {
          const out = res.output as Record<string, unknown>;
          await o.onEvent({ type: "tool_result", tool: res.toolName, output: res.toolName === "pay_and_read" ? { ...out, text: typeof out.text === "string" ? `${out.text.slice(0, 160)}…` : null } : out });
        }
        const bad = (step.content ?? []).filter((c: { type: string }) => c.type === "tool-error").length;
        wrongTools += bad;
      },
    });
    let summary = r.text.trim();
    if (!summary || wrongTools >= 2) {
      summary = o.state.payment
        ? `${summary ? `${summary} ` : ""}The model stopped early after paying. Payment: ${o.state.payment.explorer ?? "pass reused"}`
        : wrongTools >= 2
          ? "The model got lost (it called the wrong tool twice), so I stopped without paying."
          : "The model got lost before finishing, so I stopped without paying.";
    }
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "live", provider: p.label, offlineReason: null, summary, payment: o.state.payment, error: null };
  } catch (e) {
    if (e instanceof FirstCallFailed || (!o.state.live && (e as { cause?: unknown })?.cause instanceof FirstCallFailed)) throw e instanceof FirstCallFailed ? e : (e as { cause: FirstCallFailed }).cause;
    if (!o.state.live) throw new FirstCallFailed(e);
    // LIVE already shown: stay LIVE, report the error honestly, never switch label, never pay twice.
    const reason = plainReason(e);
    await o.onEvent({ type: "error", message: `The live model failed mid-run: ${reason}.` });
    const summary = o.state.payment
      ? `The live agent paid and read the article, then the model failed before writing its summary (${reason}). Payment: ${o.state.payment.explorer ?? "pass reused"}`
      : `The live model failed before paying (${reason}). No money moved.`;
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "live", provider: p.label, offlineReason: null, summary, payment: o.state.payment, error: reason };
  }
}

/** Same tool sequence with fixed reasoning text. Real knock, real payment. Labelled SCRIPTED. */
export async function runScripted(t: AgentTools, o: { budgetCcd: number; reason: string; onEvent: (e: AgentEvent) => void | Promise<void> }): Promise<AgentRun> {
  const state = { payment: null as PayResult | null };
  const fns = makeToolFns(t, o.budgetCcd, state);
  await o.onEvent({ type: "mode", mode: "scripted", reason: o.reason });
  const done = async (summary: string, error: string | null = null): Promise<AgentRun> => {
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "scripted", provider: null, offlineReason: o.reason, summary, payment: state.payment, error };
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
  o: { budgetCcd: number; providers: ProviderOption[]; noProviderReason?: string; onEvent: (e: AgentEvent) => void | Promise<void>; retryDelayMs?: number },
): Promise<AgentRun> {
  await o.onEvent({ type: "starting" });
  const reasons: string[] = [];
  try {
    for (const p of o.providers) {
      // A busy free tier (429/503) gets one retry after 2 s. Nothing has been paid yet, so retrying is safe.
      for (let attempt = 0; attempt < 2; attempt++) {
        const state = { payment: null as PayResult | null, live: false };
        try {
          return await runLive(t, p, { budgetCcd: o.budgetCcd, onEvent: o.onEvent, state });
        } catch (e) {
          if (!(e instanceof FirstCallFailed)) throw e;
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
    return await runScripted(t, { budgetCcd: o.budgetCcd, reason, onEvent: o.onEvent });
  } catch (e) {
    const message = `The agent stopped: ${plainReason(e)}.`;
    await o.onEvent({ type: "error", message });
    return { mode: reasons.length || !o.providers.length ? "scripted" : "live", provider: null, offlineReason: null, summary: message, payment: null, error: message };
  }
}
