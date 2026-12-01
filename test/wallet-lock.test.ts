import { beforeEach, describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { runAgent, type AgentEvent, type AgentTools, type ProviderOption } from "@/lib/llmagent";
import { BUSY_MESSAGE, resetMemoryLocks, withWalletLock } from "@/lib/walletlock";
import type { Transport } from "@/lib/visitor";

const AGENT = "4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ";
const wallet = { address: AccountAddress.fromBase58(AGENT), signer: buildBasicAccountSigner("11".repeat(32)) };
const PR = {
  x402Version: 2,
  resource: { url: "https://h/api/crawl/payer-binding" },
  accepts: [{ scheme: "exact", network: "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const, asset: "CCD", amount: "7000000", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", maxTimeoutSeconds: 300, extra: { feePayer: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" } }],
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A tiny chain: signing reads the account's next nonce; a settled payment bumps it. Same nonce twice = collision. */
function chain() {
  let nonce = 1;
  const signed: number[] = [];
  const paidWith: string[] = [];
  const tools = (): AgentTools => ({
    badge: "JyP9AGENT",
    wallet,
    sign: async () => {
      const n = nonce;
      signed.push(n);
      await sleep(15);
      return `signed-nonce-${n}`;
    },
    readIndex: async () => ({ price: { amountMicroCcd: "7000000", asset: "CCD" }, articles: [{ slug: "payer-binding", title: "t", summary: "s", url: "u" }] }),
    door: (): Transport => async (h): Promise<Awaited<ReturnType<Transport>>> => {
      if (!h["payment-signature"]) return { status: 402, headers: { "payment-required": encodePaymentRequiredHeader(PR) }, body: {} };
      paidWith.push(h["payment-signature"]);
      await sleep(25);
      nonce++;
      return { status: 200, headers: {} as Record<string, string>, body: { verdict: "admitted", data: { title: "t", text: "x" }, receipt: { txHash: "ab".repeat(32), explorer: { ccdexplorer: "https://ccdexplorer.io/testnet/transaction/abab" } } } };
    },
  });
  return { tools, signed, paidWith };
}

beforeEach(() => resetMemoryLocks());

describe("one agent run per wallet at a time (r2f(2))", () => {
  it("without the lock two overlapping runs sign with the same nonce (the bug this prevents)", async () => {
    const c = chain();
    await Promise.all([runAgent(c.tools(), { budgetCcd: 10, providers: [], onEvent: () => {} }), runAgent(c.tools(), { budgetCcd: 10, providers: [], onEvent: () => {} })]);
    expect(new Set(c.signed).size).toBeLessThan(c.signed.length);
  });

  it("with the lock, a second run that can't wait gets the busy message and pays nothing", async () => {
    const c = chain();
    const run = () => withWalletLock(AGENT, () => runAgent(c.tools(), { budgetCcd: 10, providers: [], onEvent: () => {} }), { waitMs: 10, pollMs: 5 });
    const [a, b] = await Promise.all([run(), run()]);
    const results = [a, b];
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, busy: true, message: BUSY_MESSAGE });
    expect(c.paidWith).toHaveLength(1);
  });

  it("with the lock, a second run that waits signs with the next nonce, never the same one", async () => {
    const c = chain();
    const run = () => withWalletLock(AGENT, () => runAgent(c.tools(), { budgetCcd: 10, providers: [], onEvent: () => {} }), { waitMs: 5000, pollMs: 5 });
    const rs = await Promise.all([run(), run(), run()]);
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(c.signed).toEqual([1, 2, 3]);
  });
});

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const call = (id: string, name: string, input: unknown) => ({ type: "tool-call" as const, toolCallId: id, toolName: name, input: JSON.stringify(input) });
const step = (content: unknown[], finish: "tool-calls" | "stop" = "tool-calls") => ({ content, finishReason: { unified: finish, raw: finish }, usage, warnings: [] }) as never;

describe("a cut-off run stops paying (r2f(2))", () => {
  it("aborted mid-run (after the quote): no payment after the abort, and the label stays LIVE", async () => {
    const c = chain();
    const ac = new AbortController();
    const steps = [step([call("1", "quote", { slug: "payer-binding" })]), step([call("2", "pay_and_read", { slug: "payer-binding", max_price_ccd: 7 })]), step([{ type: "text", text: "I paid." }], "stop")];
    let i = 0;
    const p: ProviderOption = {
      label: "Mock",
      model: new MockLanguageModelV4({
        doGenerate: async () => {
          if (i === 1) ac.abort(); // the browser goes away right after the quote came back
          return steps[Math.min(i++, steps.length - 1)] as never;
        },
      }),
    };
    const ev: AgentEvent[] = [];
    const r = await runAgent(c.tools(), { budgetCcd: 10, providers: [p], onEvent: (e) => void ev.push(e), signal: ac.signal });
    expect(c.paidWith).toHaveLength(0);
    expect(r.outcome).toBe("not_paid");
    expect(ev.filter((e) => e.type === "mode").map((e) => (e as { mode: string }).mode)).not.toContain("scripted");
  });

  it("aborted before the model answered: no SCRIPTED fallback, nothing paid", async () => {
    const c = chain();
    const ac = new AbortController();
    const p: ProviderOption = {
      label: "Mock",
      model: new MockLanguageModelV4({
        doGenerate: async () => {
          ac.abort();
          throw new Error("This operation was aborted");
        },
      }),
    };
    const ev: AgentEvent[] = [];
    const r = await runAgent(c.tools(), { budgetCcd: 10, providers: [p], onEvent: (e) => void ev.push(e), signal: ac.signal });
    expect(r.mode).toBe("cancelled");
    expect(ev.some((e) => e.type === "mode")).toBe(false);
    expect(c.paidWith).toHaveLength(0);
    expect(c.signed).toHaveLength(0);
  });
});
