import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { runAgent, type AgentEvent, type AgentTools } from "@/lib/llmagent";
import type { Transport } from "@/lib/visitor";

const AGENT = "4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ";
const wallet = { address: AccountAddress.fromBase58(AGENT), signer: buildBasicAccountSigner("11".repeat(32)) };
const PR = {
  x402Version: 2,
  resource: { url: "https://h/api/crawl/payer-binding" },
  accepts: [{ scheme: "exact", network: "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const, asset: "CCD", amount: "7000000", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", maxTimeoutSeconds: 300, extra: { feePayer: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" } }],
};

function tools() {
  const knocks: Record<string, string>[] = [];
  const door = (): Transport => async (h): Promise<Awaited<ReturnType<Transport>>> => {
    knocks.push(h);
    if (!h["payment-signature"]) return { status: 402, headers: { "payment-required": encodePaymentRequiredHeader(PR) }, body: { verdict: "payment_required" } };
    return { status: 200, headers: {} as Record<string, string>, body: { verdict: "admitted", data: { title: "A badge is public, so paying is the proof", text: "full text ".repeat(50) }, receipt: { txHash: "ab".repeat(32), explorer: { ccdexplorer: `https://ccdexplorer.io/testnet/transaction/${"ab".repeat(32)}` } } } };
  };
  const t: AgentTools = {
    badge: "JyP9AGENT",
    wallet,
    door,
    sign: async () => "signed-payment",
    readIndex: async () => ({
      price: { amountMicroCcd: "7000000", asset: "CCD" },
      articles: [
        { slug: "fast-lane", title: "A fast lane, not a wall", summary: "s", url: "u" },
        { slug: "payer-binding", title: "A badge is public, so paying is the proof", summary: "s", url: "u" },
      ],
    }),
  };
  return { t, knocks };
}

const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 10, text: 10, reasoning: 0 } };
const call = (id: string, name: string, input: unknown) => ({ type: "tool-call" as const, toolCallId: id, toolName: name, input: JSON.stringify(input) });

describe("Real AI agent", () => {
  it("without MISTRAL_API_KEY runs the SCRIPTED fallback: same real steps, labelled, never a crash", async () => {
    const { t, knocks } = tools();
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, env: {}, onEvent: (e) => void ev.push(e) });
    expect(r.mode).toBe("scripted");
    expect(r.offlineReason).toMatch(/MISTRAL_API_KEY is not set/);
    expect(ev[0]).toMatchObject({ type: "mode", mode: "scripted" });
    expect(ev.filter((e) => e.type === "tool_call").map((e) => (e as { tool: string }).tool)).toEqual(["read_index", "quote", "pay_and_read"]);
    expect(r.summary.startsWith("SCRIPTED:")).toBe(true);
    expect(r.summary).toContain("https://ccdexplorer.io/testnet/transaction/");
    expect(r.payment?.paid).toBe(true);
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(1);
  });

  it("scripted run won't pay above its budget", async () => {
    const { t, knocks } = tools();
    const r = await runAgent(t, { budgetCcd: 5, env: {}, onEvent: () => {} });
    expect(r.payment).toBeNull();
    expect(r.summary).toMatch(/above my budget/);
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(0);
  });

  it("a real Mistral provider failure (HTTP 401) before paying falls back to SCRIPTED", async () => {
    const { t } = tools();
    const fakeFetch = (async () => new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;
    const r = await runAgent(t, { budgetCcd: 10, env: { MISTRAL_API_KEY: "dummy-not-a-key" }, fetch: fakeFetch, onEvent: () => {} });
    expect(r.mode).toBe("scripted");
    expect(r.offlineReason).toMatch(/Mistral/);
  });

  it("live mode: the model reads the index, quotes, decides, pays through the tools and summarizes", async () => {
    const { t, knocks } = tools();
    const model = new MockLanguageModelV4({
      doGenerate: [
        { content: [call("1", "read_index", {})], finishReason: { unified: "tool-calls", raw: "tool_calls" }, usage, warnings: [] },
        { content: [{ type: "text", text: "Payer binding is the one. Checking the price." }, call("2", "quote", { slug: "payer-binding" })], finishReason: { unified: "tool-calls", raw: "tool_calls" }, usage, warnings: [] },
        { content: [call("3", "pay_and_read", { slug: "payer-binding", max_price_ccd: 8 })], finishReason: { unified: "tool-calls", raw: "tool_calls" }, usage, warnings: [] },
        { content: [{ type: "text", text: "Herald binds payment to the badge's wallet. A copied badge fails at payment. Paid here: https://ccdexplorer.io/testnet/transaction/abab" }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] },
      ],
    });
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, env: { MISTRAL_API_KEY: "dummy-not-a-key" }, languageModel: model, onEvent: (e) => void ev.push(e) });
    expect(r.mode).toBe("live");
    expect(ev.filter((e) => e.type === "tool_call").map((e) => (e as { tool: string }).tool)).toEqual(["read_index", "quote", "pay_and_read"]);
    expect(r.payment?.paid).toBe(true);
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(1);
    expect(r.summary).toContain("ccdexplorer.io");
  });

  it("live mode: the tool caps payment at the budget even if the model asks for more", async () => {
    const { t, knocks } = tools();
    const model = new MockLanguageModelV4({
      doGenerate: [
        { content: [call("1", "pay_and_read", { slug: "payer-binding", max_price_ccd: 100 })], finishReason: { unified: "tool-calls", raw: "tool_calls" }, usage, warnings: [] },
        { content: [{ type: "text", text: "Too expensive." }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] },
      ],
    });
    const r = await runAgent(t, { budgetCcd: 5, env: { MISTRAL_API_KEY: "x" }, languageModel: model, onEvent: () => {} });
    expect(r.payment).toBeNull();
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(0);
  });
});
