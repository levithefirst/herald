import { afterEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { runAgent, type AgentEvent, type AgentTools } from "@/lib/llmagent";
import { providersFromEnv } from "@/lib/llmproviders";
import type { Transport } from "@/lib/visitor";

const wallet = { address: AccountAddress.fromBase58("4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ"), signer: buildBasicAccountSigner("11".repeat(32)) };
const PR = {
  x402Version: 2,
  resource: { url: "https://h/api/crawl/payer-binding" },
  accepts: [{ scheme: "exact", network: "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const, asset: "CCD", amount: "7000000", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", maxTimeoutSeconds: 300, extra: { feePayer: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" } }],
};

function agentTools() {
  const paid: string[] = [];
  const door = (): Transport => async (h): Promise<Awaited<ReturnType<Transport>>> => {
    if (!h["payment-signature"]) return { status: 402, headers: { "payment-required": encodePaymentRequiredHeader(PR) }, body: {} };
    paid.push(h["payment-signature"]);
    return { status: 200, headers: {} as Record<string, string>, body: { verdict: "admitted", data: { title: "A badge is public", text: "full text" }, receipt: { txHash: "ab".repeat(32), explorer: { ccdexplorer: "https://ccdexplorer.io/testnet/transaction/abab" } } } };
  };
  const t: AgentTools = {
    badge: "JyP9AGENT",
    wallet,
    door,
    sign: async () => "signed",
    readIndex: async () => ({ price: { amountMicroCcd: "7000000", asset: "CCD" }, articles: [{ slug: "payer-binding", title: "A badge is public", summary: "s", url: "u" }] }),
  };
  return { t, paid };
}

/** A tiny OpenAI-compatible chat server, like Ollama's /v1/chat/completions. */
function fakeOpenAI(script: ((n: number) => { status: number; body: unknown })[]) {
  let n = 0;
  const seen: unknown[] = [];
  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      seen.push(JSON.parse(raw || "{}"));
      const step = script[Math.min(n, script.length - 1)]!(n++);
      res.writeHead(step.status, { "content-type": "application/json" });
      res.end(JSON.stringify(step.body));
    });
  });
  return new Promise<{ url: string; server: Server; seen: unknown[]; calls: () => number }>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, server, seen, calls: () => n })),
  );
}

const toolMsg = (id: string, name: string, args: unknown) => ({
  status: 200,
  body: { id: `c${id}`, object: "chat.completion", created: 1, model: "qwen2.5:3b", choices: [{ index: 0, finish_reason: "tool_calls", message: { role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }] } }], usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } },
});
const textMsg = (text: string) => ({ status: 200, body: { id: "cz", object: "chat.completion", created: 1, model: "qwen2.5:3b", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: text } }], usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } } });

let servers: Server[] = [];
afterEach(() => {
  servers.forEach((s) => s.close());
  servers = [];
});

const ollamaEnv = (url: string) => ({ HERALD_LLM_PROVIDER: "openai-compatible", HERALD_LLM_BASE_URL: url, HERALD_LLM_MODEL: "qwen2.5:3b", HERALD_LLM_LABEL: "Ollama on my machine · qwen2.5:3b" });
const modes = (ev: AgentEvent[]) => ev.filter((e) => e.type === "mode").map((e) => `${(e as { mode: string }).mode}:${(e as { provider?: string }).provider ?? ""}`);

describe("pluggable providers from env, no gateway", () => {
  it("OpenAI-compatible (Ollama): tool call → quote → pay → summary, LIVE with the configured label", async () => {
    const srv = await fakeOpenAI([() => toolMsg("1", "read_index", {}), () => toolMsg("2", "quote", { slug: "payer-binding" }), () => toolMsg("3", "pay_and_read", { slug: "payer-binding", max_price_ccd: 8 }), () => textMsg("Payment is bound to the badge's wallet. Copies fail. https://ccdexplorer.io/testnet/transaction/abab")]);
    servers.push(srv.server);
    const { t, paid } = agentTools();
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, ...providersFromEnv(ollamaEnv(srv.url)), onEvent: (e) => void ev.push(e) });
    expect(modes(ev)).toEqual(["live:Ollama on my machine · qwen2.5:3b"]);
    expect(r).toMatchObject({ mode: "live", provider: "Ollama on my machine · qwen2.5:3b" });
    expect(paid).toHaveLength(1);
    expect(srv.calls()).toBe(4);
  });

  it("a 402 or 401 provider falls back to SCRIPTED before paying", async () => {
    for (const status of [402, 401]) {
      const srv = await fakeOpenAI([() => ({ status, body: { error: { message: status === 402 ? "billing_no_api_budget_configured" : "Unauthorized" } } })]);
      servers.push(srv.server);
      const { t, paid } = agentTools();
      const ev: AgentEvent[] = [];
      const r = await runAgent(t, { budgetCcd: 10, ...providersFromEnv(ollamaEnv(srv.url)), onEvent: (e) => void ev.push(e) });
      expect(modes(ev)).toEqual(["scripted:"]);
      expect(r.offlineReason).toMatch(status === 402 ? /no budget/ : /rejected the key/);
      expect(paid).toHaveLength(1); // the scripted run itself pays once, the failed live call paid nothing
    }
  });

  it("503 'high demand' gets one retry after the delay, then goes LIVE", async () => {
    const srv = await fakeOpenAI([() => ({ status: 503, body: { error: { message: "high demand" } } }), () => textMsg("Nothing to buy today.")]);
    servers.push(srv.server);
    const { t } = agentTools();
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, { budgetCcd: 10, retryDelayMs: 1, ...providersFromEnv(ollamaEnv(srv.url)), onEvent: (e) => void ev.push(e) });
    expect(r.mode).toBe("live");
    expect(srv.calls()).toBe(2);
  });

  it("a model that calls a tool that doesn't exist twice ends honestly without paying", async () => {
    const srv = await fakeOpenAI([() => toolMsg("1", "buy_everything", {}), () => toolMsg("2", "buy_everything", {}), () => textMsg("")]);
    servers.push(srv.server);
    const { t, paid } = agentTools();
    const r = await runAgent(t, { budgetCcd: 10, ...providersFromEnv(ollamaEnv(srv.url)), onEvent: () => {} });
    expect(r.mode).toBe("live");
    expect(r.summary).toMatch(/The model got lost/);
    expect(paid).toHaveLength(0);
  });
});

describe("providersFromEnv", () => {
  it("google primary then mistral, with the configured label", () => {
    const { providers } = providersFromEnv({ HERALD_LLM_PROVIDER: "google", HERALD_LLM_API_KEY: "k", HERALD_LLM_MODEL: "gemini-3.1-flash-lite", HERALD_LLM_LABEL: "Gemini 3.1 Flash-Lite (Google AI Studio free tier)", HERALD_LLM_ORDER: "google,mistral", MISTRAL_API_KEY: "m" });
    expect(providers.map((p) => p.label)).toEqual(["Gemini 3.1 Flash-Lite (Google AI Studio free tier)", "Mistral · mistral-small-latest"]);
  });
  it("nothing configured: no providers and a plain reason", () => {
    expect(providersFromEnv({})).toEqual({ providers: [], noProviderReason: "live model unavailable (no model is configured on this deployment)" });
  });
  it("openai-compatible without a base URL is skipped, never guessed", () => {
    expect(providersFromEnv({ HERALD_LLM_PROVIDER: "openai-compatible", HERALD_LLM_MODEL: "x" }).providers).toHaveLength(0);
  });
});
