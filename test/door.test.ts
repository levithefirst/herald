import { beforeEach, describe, expect, it } from "vitest";
import { x402ResourceServer, type FacilitatorClient } from "@x402/core/server";
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache, REASONS } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import type { Receipt } from "@/lib/receipts";
import { fakeDeps, VALID, REVOKED } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6"; // agentWallet of token 1521 (fixture)
const STRANGER = "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB";
const SPONSOR = "4Ym2bxVrKdcvF4qMZr2TQzkn9zPdjYW1qY2rhDYaJ9vyE6WyNd";
const PAYTO = "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8";

function fakeFacilitator() {
  const calls = { verify: 0, settle: 0 };
  const client: FacilitatorClient & { calls: typeof calls; settleOk: boolean } = {
    calls,
    settleOk: true,
    async getSupported() {
      return { kinds: [{ x402Version: 2, scheme: "exact", network: NETWORK, extra: { feePayer: SPONSOR } }], extensions: [], signers: { [NETWORK]: [SPONSOR] } };
    },
    async verify(p: PaymentPayload) {
      calls.verify++;
      // The real facilitator authenticates the sender signature; here the sender is taken as signed.
      const sender = (p.payload as { signedTransaction: { header: { sender: string } } }).signedTransaction.header.sender;
      return { isValid: true, payer: sender };
    },
    async settle(p: PaymentPayload) {
      calls.settle++;
      const sender = (p.payload as { signedTransaction: { header: { sender: string } } }).signedTransaction.header.sender;
      return client.settleOk
        ? { success: true, transaction: "ab".repeat(32), network: NETWORK, payer: sender }
        : { success: false, transaction: "", network: NETWORK, errorReason: "submission_failed" };
    },
  };
  return client;
}

async function setup(opts: { noFacilitator?: boolean } = {}) {
  const fac = fakeFacilitator();
  const rs = withBindingHooks(new x402ResourceServer(fac).register(NETWORK, new ServerScheme()));
  await rs.initialize();
  const receipts: Receipt[] = [];
  const deps: DoorDeps = {
    badge: fakeDeps(),
    resourceServer: async () => (opts.noFacilitator ? null : rs),
    resources: { headline: { description: "test", produce: async () => ({ fact: "block 1" }) } },
    payTo: PAYTO,
    priceMicroCcd: "1000000",
    record: async (r) => {
      receipts.push(r);
      return true;
    },
    settleFacts: async () => ({ senderCostMicroCcd: "0", sponsor: SPONSOR, sponsorCostMicroCcd: "1234" }),
  };
  return { fac, deps, receipts };
}

function payment(accepted: PaymentRequirements, sender: string, nonce = 1): string {
  const p: PaymentPayload = {
    x402Version: 2,
    accepted,
    payload: {
      signedTransaction: {
        version: 1,
        header: { sender, nonce, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } },
        payload: { type: "transfer", toAddress: PAYTO, amount: "1000000" },
        signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} },
      },
    },
  };
  return encodePaymentSignatureHeader(p);
}

const req = (headers: Record<string, string | undefined>) => ({ resource: "headline", url: "https://herald.test/api/door/headline", source: "test", headers });

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
});

describe("the door, four visitors", () => {
  it("Stranger: refused at step 1, no payment asked, receipt written", async () => {
    const { deps, fac, receipts } = await setup();
    const r = await knock(req({}), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.noBadge]);
    expect(r.headers["PAYMENT-REQUIRED"]).toBeUndefined();
    expect(fac.calls).toEqual({ verify: 0, settle: 0 });
    expect(receipts[0]).toMatchObject({ verdict: "refused", badge: null });
  });

  it("Revoked: refused at step 3", async () => {
    const { deps } = await setup();
    const r = await knock(req({ "x-agent-badge": REVOKED }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.revoked]);
  });

  it("Badged without payment: 402 with exact/CCD requirements and the sponsor as feePayer", async () => {
    const { deps } = await setup();
    const r = await knock(req({ "x-agent-badge": VALID }), deps);
    expect(r.status).toBe(402);
    const pr = decodePaymentRequiredHeader(r.headers["PAYMENT-REQUIRED"]!);
    expect(pr.accepts[0]).toMatchObject({ scheme: "exact", network: NETWORK, asset: "CCD", amount: "1000000", payTo: PAYTO });
    expect(pr.accepts[0]!.extra.feePayer).toBe(SPONSOR);
  });

  it("Borrowed badge: passes 1-7, refused at step 9 (payer), nothing verified or settled", async () => {
    const { deps, fac, receipts } = await setup();
    const first = await knock(req({ "x-agent-badge": VALID }), deps);
    const accepted = decodePaymentRequiredHeader(first.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
    const r = await knock(req({ "x-agent-badge": VALID, "payment-signature": payment(accepted, STRANGER) }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.borrowed]);
    const steps = (r.body.checks as { step: number; status: string }[]).map((c) => `${c.step}:${c.status}`);
    expect(steps).toEqual(["1:pass", "2:pass", "3:pass", "4:pass", "5:pass", "6:pass", "7:pass", "8:pass", "9:fail"]);
    expect(fac.calls.settle).toBe(0);
    expect(receipts.at(-1)).toMatchObject({ verdict: "refused", txHash: null });
  });

  it("Badged and paid by its agentWallet: admitted with tx hash, explorer links, fee 0", async () => {
    const { deps, fac, receipts } = await setup();
    const first = await knock(req({ "x-agent-badge": VALID }), deps);
    const accepted = decodePaymentRequiredHeader(first.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
    const r = await knock(req({ "x-agent-badge": VALID, "payment-signature": payment(accepted, WALLET) }), deps);
    expect(r.status).toBe(200);
    expect(fac.calls.settle).toBe(1);
    const rec = r.body.receipt as { txHash: string; explorer: { ccdexplorer: string }; feePaidByYou: string };
    expect(rec.txHash).toBe("ab".repeat(32));
    expect(rec.explorer.ccdexplorer).toBe(`https://ccdexplorer.io/testnet/transaction/${"ab".repeat(32)}`);
    expect(rec.feePaidByYou).toBe("0 CCD");
    expect(r.headers["PAYMENT-RESPONSE"]).toBeTruthy();
    expect(receipts.at(-1)).toMatchObject({ verdict: "admitted", txHash: "ab".repeat(32) });
    expect(JSON.stringify(receipts)).not.toContain(WALLET);
  });

  it("Replay of a used PAYMENT-SIGNATURE is refused without touching the facilitator", async () => {
    const { deps, fac } = await setup();
    const first = await knock(req({ "x-agent-badge": VALID }), deps);
    const accepted = decodePaymentRequiredHeader(first.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
    const h = payment(accepted, WALLET);
    expect((await knock(req({ "x-agent-badge": VALID, "payment-signature": h }), deps)).status).toBe(200);
    const again = await knock(req({ "x-agent-badge": VALID, "payment-signature": h }), deps);
    expect(again.status).toBe(403);
    expect(fac.calls.settle).toBe(1);
  });

  it("A payment for a different amount or payee doesn't match", async () => {
    const { deps, fac } = await setup();
    const first = await knock(req({ "x-agent-badge": VALID }), deps);
    const accepted = decodePaymentRequiredHeader(first.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
    const r = await knock(req({ "x-agent-badge": VALID, "payment-signature": payment({ ...accepted, amount: "1" }, WALLET) }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.paymentInvalid]);
    expect(fac.calls.verify).toBe(0);
  });

  it("Settlement failure refuses and admits nobody", async () => {
    const { deps, fac } = await setup();
    fac.settleOk = false;
    const first = await knock(req({ "x-agent-badge": VALID }), deps);
    const accepted = decodePaymentRequiredHeader(first.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
    const r = await knock(req({ "x-agent-badge": VALID, "payment-signature": payment(accepted, WALLET) }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.settleFailed]);
  });

  it("Chain unreachable for the IdP name: the paid door refuses before asking for money", async () => {
    const { deps, fac } = await setup();
    deps.badge = fakeDeps({ identity: { status: "skip", reason: "Couldn't reach the chain for the Identity Provider name." } });
    const r = await knock(req({ "x-agent-badge": VALID }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.personUnconfirmed]);
    expect(r.headers["PAYMENT-REQUIRED"]).toBeUndefined();
    expect(fac.calls).toEqual({ verify: 0, settle: 0 });
  });

  it("Payment desk not configured: 503 after a passing badge check, never a free pass", async () => {
    const { deps } = await setup({ noFacilitator: true });
    const r = await knock(req({ "x-agent-badge": VALID }), deps);
    expect(r.status).toBe(503);
  });
});

describe("binding hooks on the real x402ResourceServer", () => {
  it("abort verify and settle when the payer isn't the agentWallet, even if called directly", async () => {
    const { fac } = await setup();
    const rs = withBindingHooks(new x402ResourceServer(fac).register(NETWORK, new ServerScheme()));
    await rs.initialize();
    const [reqs] = await rs.buildPaymentRequirements({ scheme: "exact", network: NETWORK, payTo: PAYTO, price: { amount: "1000000", asset: "CCD" } });
    const { decodePaymentSignatureHeader } = await import("@x402/core/http");
    const p = decodePaymentSignatureHeader(payment(reqs!, STRANGER));
    const ctx = { expectedPayer: WALLET, expectedPayerSource: "agentWallet" as const };
    const v = await rs.verifyPayment(p, reqs!, {}, ctx);
    expect(v).toMatchObject({ isValid: false, invalidReason: "payer_not_agent_wallet" });
    await expect(rs.settlePayment(p, reqs!, {}, ctx)).rejects.toBeTruthy();
    expect(fac.calls.settle).toBe(0);
  });
});
