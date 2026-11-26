/**
 * The "Real AI agent": a Mistral model (called directly with @ai-sdk/mistral and MISTRAL_API_KEY, no gateway) that
 * researches Herald's payer binding with a CCD budget. Its tools are the same ones the local MCP door exposes:
 * read the index, get a quote, pay and read. It decides whether the price fits its budget.
 *
 * If MISTRAL_API_KEY is missing or Mistral fails before any payment, a SCRIPTED run does the same tool sequence
 * with fixed reasoning text, still a real testnet knock and payment, and says so on screen and in the receipt
 * source (demo:llm-scripted). Nothing pretends to be the model.
 */
import { z } from "zod";
import { generateText, stepCountIs, tool } from "ai";
import { createMistral } from "@ai-sdk/mistral";
import { knockAndPay, type PayResult } from "./agentpay";
import type { Transport } from "./visitor";
import type { LoadedWallet } from "./wallet";

export const TASK = (budgetCcd: number) =>
  `Research how Herald's payer binding works. You have a budget of ${budgetCcd} CCD. Find the right article on The Herald Dispatch, check the price, pay only if it fits your budget, read it, and write a 3-sentence summary that ends with the explorer link of your payment.`;

const SYSTEM = `You are a research agent with a Concordium wallet and a Verified by Concordium badge.
Use the tools: read_index to see the articles, quote to see what one costs, pay_and_read to pay (only if the price fits your budget) and read it.
Never pay above your budget. Be brief. Your final answer is exactly three sentences and includes the explorer link if you paid.`;

export type AgentEvent =
  | { type: "mode"; mode: "live" | "scripted"; model?: string; reason?: string }
  | { type: "thought"; text: string }
  | { type: "tool_call"; tool: string; input: unknown }
  | { type: "tool_result"; tool: string; output: unknown }
  | { type: "summary"; text: string };

export interface AgentTools {
  readIndex: () => Promise<{ articles: { slug: string; title: string; summary: string; url: string }[]; price: { amountMicroCcd: string; asset: string } }>;
  /** Transport to the article door for a slug. */
  door: (slug: string) => Transport;
  badge: string;
  wallet: LoadedWallet;
  sign?: Parameters<typeof knockAndPay>[0]["sign"];
}

export interface AgentRun {
  mode: "live" | "scripted";
  model: string | null;
  offlineReason: string | null;
  summary: string;
  payment: PayResult | null;
}

function quoteTool(t: AgentTools) {
  return async (slug: string) => {
    const r = await t.door(slug)({ "x-agent-badge": t.badge });
    if (r.status !== 402) return { status: r.status, reasons: (r.body.reasons as string[] | undefined) ?? [], note: r.status === 200 ? "Already admitted (a pass is active)." : "Refused before payment." };
    const { parse402 } = await import("./agentpay");
    const a = parse402(r)?.accepts[0];
    return a ? { status: 402, priceCcd: a.asset === "CCD" ? Number(a.amount) / 1e6 : null, asset: a.asset, payTo: a.payTo, feesPaidBy: a.extra?.feePayer ?? null } : { status: 402, error: "no terms" };
  };
}

function paidSummary(p: PayResult | null) {
  return p ? { status: p.status, paid: p.paid, priceCcd: p.priceMicroCcd ? Number(p.priceMicroCcd) / 1e6 : null, txHash: p.txHash, explorer: p.explorer, reasons: p.reasons } : null;
}

/** Live run with Mistral. Throws if the model call fails; `state.paid` tells the caller whether money already moved. */
type LanguageModel = Parameters<typeof generateText>[0]["model"];

export async function runLive(
  t: AgentTools,
  o: { apiKey: string; model: string; budgetCcd: number; onEvent: (e: AgentEvent) => void | Promise<void>; state: { payment: PayResult | null }; languageModel?: LanguageModel; fetch?: typeof fetch },
): Promise<AgentRun> {
  const mistral = createMistral({ apiKey: o.apiKey, ...(o.fetch ? { fetch: o.fetch } : {}) });
  await o.onEvent({ type: "mode", mode: "live", model: o.model });
  const quote = quoteTool(t);
  const tools = {
    read_index: tool({
      description: "List the articles on The Herald Dispatch with their slugs, titles, summaries and the price.",
      inputSchema: z.object({}),
      execute: async () => {
        const i = await t.readIndex();
        return { price: i.price, articles: i.articles.map((a) => ({ slug: a.slug, title: a.title, summary: a.summary })) };
      },
    }),
    quote: tool({
      description: "Knock on an article with your badge and return the 402 payment terms (price in CCD, payee, who pays fees).",
      inputSchema: z.object({ slug: z.string() }),
      execute: async ({ slug }) => quote(slug),
    }),
    pay_and_read: tool({
      description: "Pay for an article from your own wallet (fees sponsored) and return its full text. Refuses to pay above max_price_ccd.",
      inputSchema: z.object({ slug: z.string(), max_price_ccd: z.number().positive() }),
      execute: async ({ slug, max_price_ccd }) => {
        const cap = Math.min(max_price_ccd, o.budgetCcd);
        const p = await knockAndPay({ transport: t.door(slug), badge: t.badge, wallet: t.wallet, maxMicroCcd: BigInt(Math.round(cap * 1e6)), sign: t.sign });
        if (p.paid || p.status === 200) o.state.payment = p;
        const c = p.content as { title?: string; text?: string } | null;
        return { ...paidSummary(p), title: c?.title ?? null, text: c?.text ?? null };
      },
    }),
  };
  const r = await generateText({
    model: o.languageModel ?? mistral(o.model),
    system: SYSTEM,
    prompt: TASK(o.budgetCcd),
    tools,
    stopWhen: stepCountIs(8),
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(75_000),
    onStepFinish: async (step) => {
      if (step.text) await o.onEvent({ type: "thought", text: step.text.slice(0, 600) });
      for (const c of step.toolCalls) await o.onEvent({ type: "tool_call", tool: c.toolName, input: c.input });
      for (const res of step.toolResults) {
        const out = res.output as Record<string, unknown>;
        await o.onEvent({ type: "tool_result", tool: res.toolName, output: res.toolName === "pay_and_read" ? { ...out, text: typeof out.text === "string" ? `${out.text.slice(0, 160)}…` : null } : out });
      }
    },
  });
  const summary = r.text.trim();
  await o.onEvent({ type: "summary", text: summary });
  return { mode: "live", model: o.model, offlineReason: null, summary, payment: o.state.payment };
}

/** Same tool sequence with fixed reasoning text. Real knock, real payment. Labelled SCRIPTED. */
export async function runScripted(t: AgentTools, o: { budgetCcd: number; reason: string; onEvent: (e: AgentEvent) => void | Promise<void> }): Promise<AgentRun> {
  await o.onEvent({ type: "mode", mode: "scripted", reason: o.reason });
  await o.onEvent({ type: "thought", text: "SCRIPTED: I need the article about the payer binding. Reading the index first." });
  await o.onEvent({ type: "tool_call", tool: "read_index", input: {} });
  const idx = await t.readIndex();
  await o.onEvent({ type: "tool_result", tool: "read_index", output: { articles: idx.articles.map((a) => a.slug), price: idx.price } });
  const target = idx.articles.find((a) => a.slug === "payer-binding") ?? idx.articles[0]!;
  await o.onEvent({ type: "thought", text: `SCRIPTED: "${target.title}" matches. Asking what it costs.` });
  await o.onEvent({ type: "tool_call", tool: "quote", input: { slug: target.slug } });
  const q = (await quoteTool(t)(target.slug)) as { status: number; priceCcd?: number | null };
  await o.onEvent({ type: "tool_result", tool: "quote", output: q });
  if (q.status === 402 && (q.priceCcd ?? Infinity) > o.budgetCcd) {
    const summary = `SCRIPTED: The article costs ${q.priceCcd} CCD, which is above my budget of ${o.budgetCcd} CCD, so I didn't pay. Herald quoted the price up front with a 402. No money moved.`;
    await o.onEvent({ type: "summary", text: summary });
    return { mode: "scripted", model: null, offlineReason: o.reason, summary, payment: null };
  }
  await o.onEvent({ type: "thought", text: `SCRIPTED: ${q.priceCcd ?? "?"} CCD fits my budget of ${o.budgetCcd} CCD. Paying from my own wallet.` });
  await o.onEvent({ type: "tool_call", tool: "pay_and_read", input: { slug: target.slug, max_price_ccd: o.budgetCcd } });
  const p = await knockAndPay({ transport: t.door(target.slug), badge: t.badge, wallet: t.wallet, maxMicroCcd: BigInt(Math.round(o.budgetCcd * 1e6)), sign: t.sign });
  await o.onEvent({ type: "tool_result", tool: "pay_and_read", output: paidSummary(p) });
  const summary = p.status === 200
    ? `SCRIPTED: Herald only settles a payment signed by the wallet the badge's owner registered on chain, so a copied badge passes the free checks and is refused at the till. The facilitator verifies the payer's signature against its on-chain keys and Herald checks it three times, the last right before settlement. I paid ${p.priceMicroCcd ? Number(p.priceMicroCcd) / 1e6 : "?"} CCD with zero fees: ${p.explorer ?? "(no new payment, pass reused)"}`
    : `SCRIPTED: The door refused me (${p.reasons.join(" ") || `HTTP ${p.status}`}). No money moved.`;
  await o.onEvent({ type: "summary", text: summary });
  return { mode: "scripted", model: null, offlineReason: o.reason, summary, payment: p };
}

/** Live if possible, scripted if Mistral is missing or fails before paying. Never throws for a model failure. */
export async function runAgent(
  t: AgentTools,
  o: { budgetCcd: number; onEvent: (e: AgentEvent) => void | Promise<void>; env?: Record<string, string | undefined>; languageModel?: LanguageModel; fetch?: typeof fetch },
): Promise<AgentRun> {
  const env = o.env ?? process.env;
  const apiKey = env.MISTRAL_API_KEY;
  const model = env.MISTRAL_MODEL || "mistral-small-latest";
  if (!apiKey) return runScripted(t, { budgetCcd: o.budgetCcd, reason: "MISTRAL_API_KEY is not set on this deployment", onEvent: o.onEvent });
  const state: { payment: PayResult | null } = { payment: null };
  try {
    return await runLive(t, { apiKey, model, budgetCcd: o.budgetCcd, onEvent: o.onEvent, state, languageModel: o.languageModel, fetch: o.fetch });
  } catch (e) {
    const reason = describeModelError(e);
    if (state.payment) {
      // Money already moved: don't pay twice. Report what happened, honestly.
      const summary = `The live agent paid and read the article, then Mistral failed before writing its summary (${reason}). Payment: ${state.payment.explorer ?? "pass reused"}`;
      await o.onEvent({ type: "summary", text: summary });
      return { mode: "live", model, offlineReason: reason, summary, payment: state.payment };
    }
    return runScripted(t, { budgetCcd: o.budgetCcd, reason, onEvent: o.onEvent });
  }
}

export function describeModelError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  const s = (e as { statusCode?: number })?.statusCode;
  if (s === 401 || /unauthorized|invalid api key/i.test(m)) return "Mistral rejected the API key";
  if (s === 429 || /rate limit|429/i.test(m)) return "Mistral rate limit";
  if (/abort|timeout|timed out/i.test(m)) return "Mistral timed out";
  return `Mistral error${s ? ` ${s}` : ""}`;
}
