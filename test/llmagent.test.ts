import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { makeToolFns, plainReason, runAgent, scrub, type AgentEvent, type AgentTools, type ProviderOption } from "@/lib/llmagent";
import { providersFromEnv } from "@/lib/llmproviders";
import type { Transport } from "@/lib/visitor";

const AGENT = "4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ";
const wallet = { address: AccountAddress.fromBase58(AGENT), signer: buildBasicAccountSigner("11".repeat(32)) };
const PR = {
  x402Version: 2,
  resource: { url: "https://h/api/crawl/payer-binding" },
  accepts: [{ scheme: "exact", network: "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const, asset: "CCD", amount: "7000000", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", maxTimeoutSeconds: 300, extra: { feePayer: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" } }],
};
const ENOENT = Object.assign(new Error("ENOENT: no such file or directory, scandir '/var/task/content/articles'"), { code: "ENOENT" });

function tools(over: { readIndexFails?: boolean; doorFails?: boolean; signFails?: boolean } = {}) {
  const knocks: Record<string, string>[] = [];
  const door = (): Transport => async (h): Promise<Awaited<ReturnType<Transport>>> => {
    if (over.doorFails) throw ENOENT;
    knocks.push(h);
    if (!h["payment-signature"]) return { status: 402, headers: { "payment-required": encodePaymentRequiredHeader(PR) }, body: { verdict: "payment_required" } };
    return { status: 200, headers: {} as Record<string, string>, body: { verdict: "admitted", data: { title: "A badge is public, so paying is the proof", text: "full text ".repeat(50) }, receipt: { txHash: "ab".repeat(32), explorer: { ccdexplorer: `https://ccdexplorer.io/testnet/transaction/${"ab".repeat(32)}` } } } };
  };
  const t: AgentTools = {
    badge: "JyP9AGENT",
    wallet,
    door,
    sign: async () => {
      if (over.signFails) throw new Error("gRPC UNAVAILABLE at /var/task/node_modules/x.js:1:1");
      return "signed-payment";
    },
    readIndex: async () => {
      if (over.readIndexFails) throw ENOENT;
      return {
        price: { amountMicroCcd: "7000000", asset: "CCD" },
        articles: [
          { slug: "fast-lane", title: "A fast lane, not a wall", summary: "s", url: "u" },
          { slug: "payer-binding", title: "A badge is public, so paying is the proof", summary: "s", url: "u" },
        ],
      };
    },
  };
  return { t, knocks };
}

const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 10, text: 10, reasoning: 0 } };
const call = (id: string, name: string, input: unknown) => ({ type: "tool-call" as const, toolCallId: id, toolName: name, input: JSON.stringify(input) });
const step = (content: unknown[], finish: "tool-calls" | "stop" = "tool-calls") => ({ content, finishReason: { unified: finish, raw: finish }, usage, warnings: [] }) as never;
const modes = (ev: AgentEvent[]) => ev.filter((e) => e.type === "mode").map((e) => (e as { mode: string }).mode);

function mock(steps: unknown[], failAt?: number, failWith: unknown = new Error("boom")): ProviderOption {
  let i = 0;
  return {
    label: "Mock · test-model",
    model: new MockLanguageModelV4({
      doGenerate: async () => {
        const n = i++;
        if (failAt !== undefined && n >= failAt) throw failWith;
        return steps[n] as never;
      },
    }),
  };
}

describe("label state machine: one honest label per run, decided after the first model call", () => {
  it("no provider configured: SCRIPTED only, same real steps, pays once", async () => {
    const { t, knocks } = tools();
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, providers: [], onEvent: (e) => void ev.push(e) });
    expect(ev[0]).toEqual({ type: "starting" });
    expect(modes(ev)).toEqual(["scripted"]);
    expect(r.mode).toBe("scripted");
    expect(r.offlineReason).toMatch(/no model is configured/);
    expect(ev.filter((e) => e.type === "tool_call").map((e) => (e as { tool: string }).tool)).toEqual(["read_index", "quote", "pay_and_read"]);
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(1);
  });

  it("provider answers 402 (no budget) on the first call: SCRIPTED with a plain reason, LIVE never shown", async () => {
    const { t } = tools();
    const f = (async () => new Response(JSON.stringify({ object: "error", message: "billing_no_api_budget_configured" }), { status: 402, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;
    const { providers } = providersFromEnv({ MISTRAL_API_KEY: "dummy-not-a-key" }, f);
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, providers, onEvent: (e) => void ev.push(e) });
    expect(modes(ev)).toEqual(["scripted"]);
    expect(r.offlineReason).toBe("live model unavailable (Mistral · mistral-small-latest: the model provider has no budget on this account)");
  });

  it("live success: LIVE shown once, after the first response and before any tool runs", async () => {
    const { t, knocks } = tools();
    const ev: AgentEvent[] = [];
    const p = mock([
      step([call("1", "read_index", {})]),
      step([call("2", "quote", { slug: "payer-binding" })]),
      step([call("3", "pay_and_read", { slug: "payer-binding", max_price_ccd: "8" })]),
      step([{ type: "text", text: "Payment is bound to the badge's wallet. A copied badge fails at the till. Paid: https://ccdexplorer.io/testnet/transaction/abab" }], "stop"),
    ]);
    const r = await runAgent(t, { budgetCcd: 10, providers: [p], onEvent: (e) => void ev.push(e) });
    expect(modes(ev)).toEqual(["live"]);
    expect(ev.findIndex((e) => e.type === "mode")).toBeLessThan(ev.findIndex((e) => e.type === "tool_call"));
    expect(r).toMatchObject({ mode: "live", provider: "Mock · test-model", error: null });
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(1);
  });

  it("model busy after paying: stays LIVE, never pays twice, never switches to SCRIPTED, and the money line is a result, not an error", async () => {
    const { t, knocks } = tools();
    const ev: AgentEvent[] = [];
    const p = mock([step([call("1", "pay_and_read", { slug: "payer-binding", max_price_ccd: 8 })])], 1, Object.assign(new Error("rate limit"), { statusCode: 429 }));
    const r = await runAgent(t, { budgetCcd: 10, providers: [p], onEvent: (e) => void ev.push(e), retryDelayMs: 1 });
    expect(modes(ev)).toEqual(["live"]);
    expect(r).toMatchObject({ mode: "live", outcome: "paid", error: null });
    expect(r.summary).toMatch(/^Paid 7 CCD and read "A badge is public, so paying is the proof" \(tx https:\/\/ccdexplorer\.io\/testnet\/transaction\/(ab)+\)\. The model was too busy to write its own summary, so this line comes from the tool results\.$/);
    expect(ev.some((e) => e.type === "error")).toBe(false);
    expect(ev.find((e) => e.type === "summary")).toMatchObject({ source: "tools" });
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(1);
  });

  it("first provider fails, second works: LIVE with the second provider's label", async () => {
    const { t } = tools();
    const bad = mock([], 0, Object.assign(new Error("Unauthorized"), { statusCode: 401 }));
    const good = { ...mock([step([{ type: "text", text: "Done." }], "stop")]), label: "Ollama · qwen2.5:3b" };
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, providers: [bad, good], onEvent: (e) => void ev.push(e) });
    expect(modes(ev)).toEqual(["live"]);
    expect(r.provider).toBe("Ollama · qwen2.5:3b");
  });

  it("the tool caps payment at the budget even if the model asks for more", async () => {
    const { t, knocks } = tools();
    const p = mock([step([call("1", "pay_and_read", { slug: "payer-binding", max_price_ccd: 100 })]), step([{ type: "text", text: "Too expensive." }], "stop")]);
    const r = await runAgent(t, { budgetCcd: 5, providers: [p], onEvent: () => {} });
    expect(r.payment).toBeNull();
    expect(knocks.filter((k) => k["payment-signature"])).toHaveLength(0);
  });
});

describe("every tool catches its own errors", () => {
  it("read_index, quote and pay_and_read return { error } with a plain reason", async () => {
    const st = { payment: null };
    const a = makeToolFns(tools({ readIndexFails: true }).t, 10, st);
    expect(await a.readIndex()).toEqual({ error: "That didn't work: a server file was missing." });
    const b = makeToolFns(tools({ doorFails: true }).t, 10, st);
    expect(await b.quote("payer-binding")).toEqual({ error: "That didn't work: a server file was missing." });
    const c = makeToolFns(tools({ signFails: true }).t, 10, st);
    const out = (await c.payAndRead("payer-binding", 10)) as { error: string };
    expect(out.error).toMatch(/^That didn't work:/);
  });

  it("no event ever carries a filesystem path, ENOENT or a stack, even when the index read crashes", async () => {
    const { t } = tools({ readIndexFails: true });
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, providers: [], onEvent: (e) => void ev.push(e) });
    const all = JSON.stringify({ ev, r });
    for (const bad of ["/var/task", "ENOENT", "node_modules", "    at "]) expect(all).not.toContain(bad);
    expect(r.summary).toMatch(/couldn't read the index/);
  });

  it("plainReason and scrub never leak paths or env names", () => {
    expect(plainReason(ENOENT)).toBe("a server file was missing");
    expect(scrub("failed at /var/task/lib/x.js reading MISTRAL_API_KEY")).toBe("failed at [path] reading [setting]");
  });
});
