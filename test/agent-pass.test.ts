import { beforeEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { x402ResourceServer } from "@x402/core/server";
import { encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import { MemoryPassStore } from "@/lib/pass";
import { runAgent, type AgentTools } from "@/lib/llmagent";
import type { Transport } from "@/lib/visitor";
import { demoPassKeeper, resetMemoryDemoPass } from "@/lib/demopass";
import { RunLabel, runLabel } from "@/components/RunLabel";
import { fakeDeps, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";
const SPONSOR = "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X";
const PAYTO = "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6";

function door() {
  let settles = 0;
  const rs = withBindingHooks(
    new x402ResourceServer({
      async getSupported() {
        return { kinds: [{ x402Version: 2, scheme: "exact", network: NETWORK, extra: { feePayer: SPONSOR } }], extensions: [], signers: {} };
      },
      async verify(p) {
        return { isValid: true, payer: (p.payload as { signedTransaction: { header: { sender: string } } }).signedTransaction.header.sender };
      },
      async settle() {
        settles++;
        return { success: true, transaction: `${settles}`.padStart(64, "e"), network: NETWORK };
      },
    }).register(NETWORK, new ServerScheme()),
  );
  const deps: DoorDeps = {
    badge: fakeDeps({}),
    resourceServer: async () => {
      await rs.initialize();
      return rs;
    },
    resources: { "crawl:payer-binding": { description: "t", produce: async () => ({ title: "A badge is public, so paying is the proof", text: "full" }) } },
    payTo: PAYTO,
    priceMicroCcd: "7000000",
    priceAsset: "CCD",
    priceGuard: { ok: true },
    pass: { secret: "test-secret-not-real-0123456789abcdef", store: new MemoryPassStore(), minutes: 15, maxUses: 50 },
    record: async () => true,
    settleFacts: async () => ({ senderCostMicroCcd: "0", sponsor: SPONSOR, sponsorCostMicroCcd: "4997954" }),
  };
  const transport: Transport = async (h) => {
    const r = await knock({ resource: "crawl:payer-binding", url: "https://h/api/crawl/payer-binding", source: "demo:llm-live", headers: h }, deps);
    return { status: r.status, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), v])), body: r.body as Record<string, unknown> };
  };
  return { transport, settles: () => settles };
}

let nonce = 1;
const pay = (accepted: PaymentRequirements) => {
  const p: PaymentPayload = {
    x402Version: 2,
    accepted,
    payload: { signedTransaction: { version: 1, header: { sender: WALLET, nonce: nonce++, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } }, payload: { type: "transfer", toAddress: PAYTO, amount: accepted.amount }, signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} } } },
  };
  return encodePaymentSignatureHeader(p);
};

function tools(d: ReturnType<typeof door>): AgentTools {
  return {
    badge: VALID,
    wallet: { address: AccountAddress.fromBase58(WALLET), signer: buildBasicAccountSigner("11".repeat(32)) },
    sign: async (pr) => pay(pr.accepts[0]!),
    readIndex: async () => ({ price: { amountMicroCcd: "7000000", asset: "CCD" }, articles: [{ slug: "payer-binding", title: "A badge is public, so paying is the proof", summary: "s", url: "u" }] }),
    door: () => d.transport,
    passKeeper: demoPassKeeper("agent-llm-test"),
  };
}

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
  resetMemoryDemoPass();
});

describe("the hosted AI agent reuses its pass (r3(2))", () => {
  it("two runs inside 15 minutes make one payment; the second summary names the tx that bought the pass", async () => {
    const d = door();
    const a = await runAgent(tools(d), { budgetCcd: 10, providers: [], onEvent: () => {} });
    expect(a.outcome).toBe("paid");
    const buyTx = a.payment!.txHash!;
    const b = await runAgent(tools(d), { budgetCcd: 10, providers: [], onEvent: () => {} });
    expect(d.settles()).toBe(1);
    expect(b.outcome).toBe("pass_reused");
    expect(b.payment).toMatchObject({ via: "pass", boughtInTx: buyTx });
    expect(b.payment!.explorer).toContain(buyTx);
  });

  it("the tool result says 'Pass reused, no new payment (bought in tx …)'", async () => {
    const d = door();
    await runAgent(tools(d), { budgetCcd: 10, providers: [], onEvent: () => {} });
    const results: unknown[] = [];
    await runAgent(tools(d), { budgetCcd: 10, providers: [], onEvent: (e) => void (e.type === "tool_result" && e.tool === "pay_and_read" && results.push(e.output)) });
    expect(results[0]).toMatchObject({ via: "pass", note: expect.stringMatching(/^Pass reused, no new payment \(bought in tx https:\/\/ccdexplorer\.io\/testnet\/transaction\/e+1\)\.$/) });
  });
});

describe("run buttons say what they'll do before anyone pays (r3(2))", () => {
  const html = (p: Parameters<typeof runLabel>[0]) => renderToStaticMarkup(createElement(RunLabel, p));
  it("replay ticked: Show last run", () => expect(html({ replay: true, kind: "pays", passLive: false })).toContain("Show last run"));
  it("replay unticked, no pass: Run live (pays 7 testnet CCD)", () => expect(html({ replay: false, kind: "pays", passLive: false, price: "7 CCD" })).toContain("Run live (pays 7 testnet CCD)"));
  it("replay unticked, live pass: Run live (pass reused, no new payment)", () => expect(html({ replay: false, kind: "pays", passLive: true })).toContain("Run live (pass reused, no new payment)"));
  it("the borrowed badge never claims it pays", () => expect(runLabel({ replay: false, kind: "refused_payment", passLive: false })).toBe("Run live (signs a payment Herald refuses)"));
});
