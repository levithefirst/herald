import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { runAgent, type AgentEvent, type AgentTools, type ProviderOption } from "@/lib/llmagent";
import type { Transport } from "@/lib/visitor";

const wallet = { address: AccountAddress.fromBase58("4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ"), signer: buildBasicAccountSigner("11".repeat(32)) };
const TX = "7a".repeat(32);
const LINK = `https://ccdexplorer.io/testnet/transaction/${TX}`;
const PR = {
  x402Version: 2,
  resource: { url: "https://h/api/crawl/payer-binding" },
  accepts: [{ scheme: "exact", network: "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const, asset: "CCD", amount: "7000000", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", maxTimeoutSeconds: 300, extra: { feePayer: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" } }],
};

function tools() {
  let payments = 0;
  const t: AgentTools = {
    badge: "JyP9AGENT",
    wallet,
    sign: async () => "signed",
    readIndex: async () => ({ price: { amountMicroCcd: "7000000", asset: "CCD" }, articles: [{ slug: "payer-binding", title: "A badge is public, so paying is the proof", summary: "s", url: "u" }] }),
    door: (): Transport => async (h): Promise<Awaited<ReturnType<Transport>>> => {
      if (!h["payment-signature"]) return { status: 402, headers: { "payment-required": encodePaymentRequiredHeader(PR) }, body: {} };
      payments++;
      return { status: 200, headers: {} as Record<string, string>, body: { verdict: "admitted", data: { title: "A badge is public, so paying is the proof", text: "The payment must come from the badge's wallet." }, receipt: { txHash: TX, explorer: { ccdexplorer: LINK } } } };
    },
  };
  return { t, payments: () => payments };
}

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const call = (id: string, name: string, input: unknown) => ({ type: "tool-call" as const, toolCallId: id, toolName: name, input: JSON.stringify(input) });
const step = (content: unknown[], finish: "tool-calls" | "stop" = "tool-calls") => ({ content, finishReason: { unified: finish, raw: finish }, usage, warnings: [] }) as never;
const timeout = () => Object.assign(new Error("The operation timed out."), { name: "TimeoutError" });

/** The loop model pays on its first turn, then every later call (its own summary attempts) times out. */
function loopModel(calls: { tools: unknown }[]) {
  let i = 0;
  return new MockLanguageModelV4({
    doGenerate: async (opts) => {
      calls.push({ tools: (opts as { tools?: unknown[] }).tools });
      if (i++ === 0) return step([call("1", "pay_and_read", { slug: "payer-binding", max_price_ccd: 8 })]);
      throw timeout();
    },
  });
}

describe("the live agent finishes its own summary (r3(1))", () => {
  it("loop model's summary turn times out, the fallback model writes it: outcome paid, the model's summary with the real link", async () => {
    const { t, payments } = tools();
    const mainCalls: { tools: unknown }[] = [];
    const fbCalls: { tools: unknown }[] = [];
    const p: ProviderOption = {
      label: "Gemini · main",
      model: loopModel(mainCalls),
      summaryFallback: {
        label: "Gemini · fallback",
        model: new MockLanguageModelV4({
          doGenerate: async (opts) => {
            fbCalls.push({ tools: (opts as { tools?: unknown[] }).tools });
            return step([{ type: "text", text: `Herald only settles a payment from the badge's own wallet. A copied badge is refused at the till. I paid 7 CCD: ${LINK}` }], "stop");
          },
        }),
      },
    };
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, providers: [p], onEvent: (e) => void ev.push(e), retryDelayMs: 1 });
    expect(r).toMatchObject({ mode: "live", outcome: "paid", error: null });
    expect(r.summary).toBe(`Herald only settles a payment from the badge's own wallet. A copied badge is refused at the till. I paid 7 CCD: ${LINK}`);
    expect(ev.find((e) => e.type === "summary")).toMatchObject({ source: "model" });
    expect(payments()).toBe(1);
    // The main model was retried once for the summary, then the fallback answered.
    expect(mainCalls).toHaveLength(3);
    expect(fbCalls).toHaveLength(1);
    // Every part is timed, so a slow run says which part ran long.
    const parts = ev.filter((e) => e.type === "timing").map((e) => (e as { part: string }).part);
    expect(parts).toEqual(expect.arrayContaining(["model", "tool", "summary"]));
  });

  it("the summary calls have no tools, so nothing more can be paid", async () => {
    const { t } = tools();
    const mainCalls: { tools: unknown }[] = [];
    const fbCalls: { tools: unknown }[] = [];
    const p: ProviderOption = { label: "main", model: loopModel(mainCalls), summaryFallback: { label: "fb", model: new MockLanguageModelV4({ doGenerate: async (o) => (fbCalls.push({ tools: (o as { tools?: unknown[] }).tools }), step([{ type: "text", text: "ok" }], "stop")) }) } };
    await runAgent(t, { budgetCcd: 10, providers: [p], onEvent: () => {}, retryDelayMs: 1 });
    expect((mainCalls[0]!.tools as unknown[]).length).toBe(3); // the loop has the three tools
    for (const c of [...mainCalls.slice(1), ...fbCalls]) expect(c.tools === undefined || (c.tools as unknown[]).length === 0).toBe(true);
  });

  it("every summary call fails: the reworded line shows as a result, not an error", async () => {
    const { t, payments } = tools();
    const p: ProviderOption = { label: "main", model: loopModel([]), summaryFallback: { label: "fb", model: new MockLanguageModelV4({ doGenerate: async () => Promise.reject(Object.assign(new Error("high demand"), { statusCode: 503 })) }) } };
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, providers: [p], onEvent: (e) => void ev.push(e), retryDelayMs: 1 });
    expect(r).toMatchObject({ mode: "live", outcome: "paid", error: null });
    expect(r.summary).toBe(`Paid 7 CCD and read "A badge is public, so paying is the proof" (tx ${LINK}). The model was too busy to write its own summary, so this line comes from the tool results.`);
    expect(ev.some((e) => e.type === "error")).toBe(false);
    expect(ev.find((e) => e.type === "summary")).toMatchObject({ source: "tools" });
    expect(payments()).toBe(1);
  });
});
