import { beforeEach, describe, expect, it } from "vitest";
import { x402ResourceServer } from "@x402/core/server";
import { encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { AccountAddress, buildBasicAccountSigner } from "@concordium/web-sdk";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import { MemoryPassStore } from "@/lib/pass";
import { visit, type Transport, type VisitorSetup } from "@/lib/visitor";
import { demoPassKeeper, freshKeeper, resetMemoryDemoPass } from "@/lib/demopass";
import { fakeDeps, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";
const SPONSOR = "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X";
const PAYTO = "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6";

/** The real door (lib/door.ts) with passes and a local facilitator that counts settles. */
function door(maxUses = 50) {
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
        return { success: true, transaction: `${settles}`.padStart(64, "d"), network: NETWORK };
      },
    }).register(NETWORK, new ServerScheme()),
  );
  const deps: DoorDeps = {
    badge: fakeDeps({}),
    resourceServer: async () => {
      await rs.initialize();
      return rs;
    },
    resources: { "crawl:payer-binding": { description: "t", produce: async () => ({ text: "full" }) } },
    payTo: PAYTO,
    priceMicroCcd: "7000000",
    priceAsset: "CCD",
    priceGuard: { ok: true },
    pass: { secret: "test-secret-not-real-0123456789abcdef", store: new MemoryPassStore(), minutes: 15, maxUses },
    record: async () => true,
    settleFacts: async () => ({ senderCostMicroCcd: "0", sponsor: SPONSOR, sponsorCostMicroCcd: "4997954" }),
  };
  const transport: Transport = async (h) => {
    const r = await knock({ resource: "crawl:payer-binding", url: "https://h/api/crawl/payer-binding", source: "demo:badged", headers: h }, deps);
    return { status: r.status, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), v])), body: r.body as Record<string, unknown> };
  };
  return { transport, settles: () => settles };
}

let nonce = 1;
function pay(accepted: PaymentRequirements): string {
  const p: PaymentPayload = {
    x402Version: 2,
    accepted,
    payload: { signedTransaction: { version: 1, header: { sender: WALLET, nonce: nonce++, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } }, payload: { type: "transfer", toAddress: PAYTO, amount: accepted.amount }, signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} } } },
  };
  return encodePaymentSignatureHeader(p);
}

const setup = (): VisitorSetup => ({
  badges: { badged: VALID },
  wallets: { badged: { address: AccountAddress.fromBase58(WALLET), signer: buildBasicAccountSigner("11".repeat(32)) } },
  sign: async (pr) => pay(pr.accepts[0]!),
  passKeeper: demoPassKeeper("badged-test"),
});

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
  resetMemoryDemoPass();
});

describe("demo badged visitor reuses its pass across runs (r2f(3))", () => {
  it("two runs inside 15 minutes make one payment; the second is admitted on the saved pass", async () => {
    const d = door();
    const first = await visit("badged", d.transport, setup());
    expect(first).toMatchObject({ paid: true });
    expect(first.final.status).toBe(200);
    const events: string[] = [];
    const second = await visit("badged", d.transport, setup(), (e) => void events.push(JSON.stringify(e)));
    expect(second).toMatchObject({ paid: false, passReused: true });
    expect(second.final.status).toBe(200);
    expect(events[0]).toContain('"savedPass":true');
    expect(d.settles()).toBe(1);
  });

  it("a used-up pass is forgotten and the next run pays once more", async () => {
    const d = door(2); // the paid request and its in-run reuse use both uses
    await visit("badged", d.transport, setup());
    const second = await visit("badged", d.transport, setup());
    expect(second).toMatchObject({ paid: true });
    expect(d.settles()).toBe(2);
  });

  it("a pass older than its expiry isn't offered", async () => {
    let t = Date.parse("2026-11-27T10:00:00Z");
    const k = demoPassKeeper("clock", () => t);
    await k.set("hp1.x.y", "2026-11-27T10:15:00Z");
    expect(await k.get()).toBe("hp1.x.y");
    t += 16 * 60_000;
    expect(await k.get()).toBeNull();
  });
});

describe("the one-click live test always pays (fresh)", () => {
  it("a fresh run skips the stored pass: 402, signed transfer, settle, access, every time; the next ordinary run reuses its pass", async () => {
    const d = door();
    await visit("badged", d.transport, setup());
    const events: string[] = [];
    const fresh = await visit("badged", d.transport, { ...setup(), passKeeper: freshKeeper(demoPassKeeper("badged-test")) }, (e) => void events.push(e.type));
    expect(fresh).toMatchObject({ paid: true });
    expect(fresh.final.status).toBe(200);
    expect(events).toEqual(expect.arrayContaining(["payment_required", "paying"]));
    expect(d.settles()).toBe(2);
    const ordinary = await visit("badged", d.transport, setup());
    expect(ordinary).toMatchObject({ paid: false, passReused: true });
    expect(d.settles()).toBe(2);
  });

  it("the 402 event names the payee and the fee sponsor", async () => {
    const d = door();
    const evs: { type: string; payTo?: string; feePayer?: string | null }[] = [];
    await visit("badged", d.transport, setup(), (e) => void evs.push(e as never));
    expect(evs.find((e) => e.type === "payment_required")).toMatchObject({ payTo: PAYTO, feePayer: SPONSOR });
  });
});
