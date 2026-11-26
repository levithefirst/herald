import { beforeEach, describe, expect, it } from "vitest";
import { x402ResourceServer } from "@x402/core/server";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { encodePaymentSignatureHeader } from "@x402/core/http";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache, REASONS } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import { visit, plan, type Transport, type VisitorSetup } from "@/lib/visitor";
import { fakeDeps, REVOKED, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";
const STRANGER = "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB";
const SPONSOR = "4Ym2bxVrKdcvF4qMZr2TQzkn9zPdjYW1qY2rhDYaJ9vyE6WyNd";
const PAYTO = "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8";
const w = (a: string) => ({ address: AccountAddress.fromBase58(a), signer: buildBasicAccountSigner("11".repeat(32)) });

async function inProcess(): Promise<{ t: Transport; settles: () => number }> {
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
        return { success: true, transaction: "cd".repeat(32), network: NETWORK };
      },
    }).register(NETWORK, new ServerScheme()),
  );
  await rs.initialize();
  const deps: DoorDeps = {
    badge: fakeDeps(),
    resourceServer: async () => rs,
    resources: { headline: { description: "t", produce: async () => ({ ok: 1 }) } },
    payTo: PAYTO,
    priceMicroCcd: "1000000",
    record: async () => true,
  };
  const t: Transport = async (headers) => {
    const r = await knock({ resource: "headline", url: "https://h/api/door/headline", source: "test", headers }, deps);
    return { status: r.status, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), v])), body: r.body };
  };
  return { t, settles: () => settles };
}

// A stand-in signer that produces the same payload shape as the official client (the real one needs gRPC for the nonce).
const fakeSign: VisitorSetup["sign"] = async (pr, payer) =>
  encodePaymentSignatureHeader({
    x402Version: 2,
    accepted: pr.accepts[0]!,
    payload: {
      signedTransaction: {
        version: 1,
        header: { sender: payer.address.address, nonce: 1, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } },
        payload: { type: "transfer", toAddress: PAYTO, amount: pr.accepts[0]!.amount },
        signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} },
      },
    },
  });

const setup: VisitorSetup = { badges: { badged: VALID, revoked: REVOKED }, wallets: { badged: w(WALLET), stranger: w(STRANGER) }, sign: fakeSign };

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
});

describe("four visitors through the real door code", () => {
  it("stranger → 403 step 1", async () => {
    const { t } = await inProcess();
    const r = await visit("stranger", t, setup);
    expect(r.final.status).toBe(403);
    expect(r.final.body.reasons).toEqual([REASONS.noBadge]);
  });
  it("revoked → 403 step 3", async () => {
    const { t } = await inProcess();
    expect((await visit("revoked", t, setup)).final.body.reasons).toEqual([REASONS.revoked]);
  });
  it("borrowed → 402, pays from the wrong wallet, 403 step 8, nothing settled", async () => {
    const { t, settles } = await inProcess();
    const events: string[] = [];
    const r = await visit("borrowed", t, setup, (e) => {
      events.push(e.type);
    });
    expect(events).toEqual(["knock", "payment_required", "paying", "knock"]);
    expect(r.final.status).toBe(403);
    expect(r.final.body.reasons).toEqual([REASONS.borrowed]);
    expect(settles()).toBe(0);
  });
  it("badged → 402, pays, 200 admitted", async () => {
    const { t, settles } = await inProcess();
    const r = await visit("badged", t, setup);
    expect(r.final.status).toBe(200);
    expect(r.paid).toBe(true);
    expect(settles()).toBe(1);
  });
  it("names missing setup by env var, never by value", () => {
    expect(plan("badged", { badges: {}, wallets: {} }).missing).toEqual(["VISITOR_BADGED_BADGE", "VISITOR_BADGED_WALLET_EXPORT"]);
  });
});
