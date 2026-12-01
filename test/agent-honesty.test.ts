import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { honestSummary, runAgent, type AgentEvent, type AgentTools, type ProviderOption } from "@/lib/llmagent";
import type { Transport } from "@/lib/visitor";

const AGENT = "4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ";
const wallet = { address: AccountAddress.fromBase58(AGENT), signer: buildBasicAccountSigner("11".repeat(32)) };
const TX = "ab".repeat(32);
const REAL = `https://ccdexplorer.io/testnet/transaction/${TX}`;
const FAKE = `https://ccdexplorer.io/testnet/transaction/${"99".repeat(32)}`;
const PR = {
  x402Version: 2,
  resource: { url: "https://h/api/crawl/payer-binding" },
  accepts: [{ scheme: "exact", network: "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const, asset: "CCD", amount: "7000000", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", maxTimeoutSeconds: 300, extra: { feePayer: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X" } }],
};

function tools() {
  const knocks: { slug: string; h: Record<string, string> }[] = [];
  const t: AgentTools = {
    badge: "JyP9AGENT",
    wallet,
    sign: async () => "signed-payment",
    readIndex: async () => ({ price: { amountMicroCcd: "7000000", asset: "CCD" }, articles: [{ slug: "payer-binding", title: "A badge is public, so paying is the proof", summary: "s", url: "u" }] }),
    door: (slug): Transport => async (h): Promise<Awaited<ReturnType<Transport>>> => {
      knocks.push({ slug, h });
      if (!h["payment-signature"]) return { status: 402, headers: { "payment-required": encodePaymentRequiredHeader(PR) }, body: {} };
      return { status: 200, headers: {} as Record<string, string>, body: { verdict: "admitted", data: { title: "t", text: "x" }, receipt: { txHash: TX, explorer: { ccdexplorer: REAL } } } };
    },
  };
  return { t, knocks };
}

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const call = (id: string, name: string, input: unknown) => ({ type: "tool-call" as const, toolCallId: id, toolName: name, input: JSON.stringify(input) });
const step = (content: unknown[], finish: "tool-calls" | "stop" = "tool-calls") => ({ content, finishReason: { unified: finish, raw: finish }, usage, warnings: [] }) as never;
function mock(steps: unknown[]): ProviderOption {
  let i = 0;
  return { label: "Mock · small-model", model: new MockLanguageModelV4({ doGenerate: async () => steps[Math.min(i++, steps.length - 1)] as never }) };
}

describe("the agent never claims a payment that didn't happen (r2f(1))", () => {
  it("wrong slug, then a made-up payment claim: summary says no payment, no explorer link, nothing knocked", async () => {
    const { t, knocks } = tools();
    const ev: AgentEvent[] = [];
    const r = await runAgent(t, {
      budgetCcd: 10,
      providers: [
        mock([
          step([call("1", "quote", { slug: "payment-summary" })]),
          step([{ type: "text", text: `I paid 7 CCD and read the article. ${FAKE}` }], "stop"),
        ]),
      ],
      onEvent: (e) => void ev.push(e),
    });
    expect(r.mode).toBe("live");
    expect(r.outcome).toBe("not_paid");
    expect(r.summary).toBe(`I didn't pay: the article I asked for ("payment-summary") doesn't exist (404). No money moved.`);
    expect(r.summary).not.toMatch(/ccdexplorer|ccdscan|I paid/);
    expect(JSON.stringify(ev.filter((e) => e.type === "summary"))).not.toMatch(/ccdexplorer/);
    expect(knocks).toHaveLength(0); // the tool refused the unknown slug before any knock
    const res = ev.find((e) => e.type === "tool_result") as { output: { error: string } };
    expect(res.output.error).toBe("unknown slug, pick one of: payer-binding");
  });

  it("two 404 picks in a row end the run as 'got lost', without paying", async () => {
    const { t, knocks } = tools();
    const r = await runAgent(t, {
      budgetCcd: 10,
      providers: [mock([step([call("1", "quote", { slug: "nope" })]), step([call("2", "pay_and_read", { slug: "nope-2", max_price_ccd: 7 })]), step([call("3", "pay_and_read", { slug: "payer-binding", max_price_ccd: 7 })])])],
      onEvent: () => {},
    });
    expect(r.outcome).toBe("not_paid");
    expect(r.summary).toMatch(/^The model got lost \(two wrong picks in a row, last "nope-2", which doesn't exist\), so I stopped without paying/);
    expect(knocks.filter((k) => k.h["payment-signature"])).toHaveLength(0);
  });

  it("read_index lists the valid slugs explicitly", async () => {
    const { t } = tools();
    const ev: AgentEvent[] = [];
    await runAgent(t, { budgetCcd: 10, providers: [mock([step([call("1", "read_index", {})]), step([{ type: "text", text: "done" }], "stop")])], onEvent: (e) => void ev.push(e) });
    const res = ev.find((e) => e.type === "tool_result") as { output: { slugs: string[] } };
    expect(res.output.slugs).toEqual(["payer-binding"]);
  });

  it("a pass reuse shows the buying tx link once, inside the pass line", () => {
    const pay = { ok: true, status: 200, paid: false, via: "pass" as const, priceMicroCcd: null, txHash: null, explorer: REAL, pass: "p", content: null, reasons: [] };
    const { summary, outcome } = honestSummary(`Payer binding stops borrowed badges. ${REAL}`, { payment: pay }, 10);
    expect(outcome).toBe("pass_reused");
    expect(summary).toBe(`Payer binding stops borrowed badges. Pass reused, no new payment (bought in tx ${REAL}).`);
    expect(summary.split(REAL).length - 1).toBe(1);
  });

  it("a real payment keeps only the real explorer link, and adds it if the model left it out", () => {
    const pay = { ok: true, status: 200, paid: true, via: "payment" as const, priceMicroCcd: "7000000", txHash: TX, explorer: REAL, pass: null, content: null, reasons: [] };
    expect(honestSummary(`Paid. Proof: ${FAKE} and ${REAL}`, { payment: pay }, 10)).toEqual({ summary: `Paid. Proof: and ${REAL}`, outcome: "paid" });
    expect(honestSummary("It works by binding the payer.", { payment: pay }, 10).summary).toBe(`It works by binding the payer. Payment: ${REAL}`);
    expect(honestSummary("I paid!", { payment: null, note: { kind: "over_budget", priceCcd: 12 } }, 10)).toEqual({ summary: "I didn't pay: the price (12 CCD) was over my budget of 10 CCD. No money moved.", outcome: "not_paid" });
  });
});
