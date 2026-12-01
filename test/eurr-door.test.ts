import { beforeEach, describe, expect, it } from "vitest";
import { x402ResourceServer } from "@x402/core/server";
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import { heraldEngine } from "@/lib/engine";
import { EURR_BANNER, eurrEntry, handlePublisherRequest, type Publisher } from "@/lib/publishers";
import { fakeDeps, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";
const SPONSOR = "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X";
const PAYTO = "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6";

/** The real door (lib/door.ts) with a local facilitator that counts settles. */
function setup() {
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
        return { success: true, transaction: "e".repeat(64), network: NETWORK };
      },
    }).register(NETWORK, new ServerScheme()),
  );
  const deps: DoorDeps = {
    badge: fakeDeps({}),
    resourceServer: async () => {
      await rs.initialize();
      return rs;
    },
    resources: {},
    payTo: "unused",
    priceMicroCcd: "unused",
    priceGuard: { ok: true },
    record: async () => true,
    settleFacts: async () => ({ senderCostMicroCcd: "0", sponsor: SPONSOR, sponsorCostMicroCcd: "5197665" }),
  };
  return { engine: heraldEngine({ deps: () => deps }), settles: () => settles };
}

function pay(accepted: PaymentRequirements): string {
  const p: PaymentPayload = {
    x402Version: 2,
    accepted,
    payload: { signedTransaction: { version: 1, header: { sender: WALLET, nonce: 1, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } }, payload: { type: "transfer", toAddress: PAYTO, amount: accepted.amount }, signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} } } },
  };
  return encodePaymentSignatureHeader(p);
}

const URL_ = "https://useherald.vercel.app/api/p/dispatch-eurr/payer-binding";
const entry = (env: Record<string, string> = {}): Publisher => ({ ...eurrEntry(env), payTo: PAYTO });

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
});

describe("EURR quote-only door", () => {
  it("returns a real x402 402 priced in EURR atomic units, with the banner", async () => {
    const { engine } = setup();
    const r = await handlePublisherRequest(new Request(URL_, { headers: { "x-agent-badge": VALID } }), entry(), engine, ["payer-binding"]);
    expect(r.status).toBe(402);
    expect(r.headers.get("x-herald-quote-only")).toBe("true");
    const a = decodePaymentRequiredHeader(r.headers.get("PAYMENT-REQUIRED")!).accepts[0]!;
    expect(a).toMatchObject({ scheme: "exact", network: NETWORK, asset: "EURR", amount: "100000", payTo: PAYTO });
    const body = (await r.json()) as { banner: string; quoteOnly: boolean };
    expect(body).toMatchObject({ banner: EURR_BANNER, quoteOnly: true });
  });

  it("refuses to settle while HERALD_EURR_ENABLED isn't true: a payment never reaches the facilitator", async () => {
    const { engine, settles } = setup();
    const q = await handlePublisherRequest(new Request(URL_, { headers: { "x-agent-badge": VALID } }), entry(), engine, ["payer-binding"]);
    const accepted = decodePaymentRequiredHeader(q.headers.get("PAYMENT-REQUIRED")!).accepts[0]!;
    const paid = await handlePublisherRequest(new Request(URL_, { headers: { "x-agent-badge": VALID, "payment-signature": pay(accepted) } }), entry(), engine, ["payer-binding"]);
    expect(paid.status).toBe(403);
    expect(await paid.json()).toMatchObject({ error: "quote_only", banner: EURR_BANNER });
    const pass = await handlePublisherRequest(new Request(URL_, { headers: { "x-agent-badge": VALID, "x-herald-pass": "hp1.x.y" } }), entry(), engine, ["payer-binding"]);
    expect(pass.status).toBe(403);
    expect(settles()).toBe(0);
  });

  it("with HERALD_EURR_ENABLED=true the same door settles, under its own resource family", async () => {
    const { engine, settles } = setup();
    const p = entry({ HERALD_EURR_ENABLED: "true", HERALD_EURR_PRICE_ATOMIC: "250000" });
    expect(p.quoteOnly).toBeUndefined();
    const q = await handlePublisherRequest(new Request(URL_, { headers: { "x-agent-badge": VALID } }), p, engine, ["payer-binding"]);
    const accepted = decodePaymentRequiredHeader(q.headers.get("PAYMENT-REQUIRED")!).accepts[0]!;
    expect(accepted.amount).toBe("250000");
    const paid = await handlePublisherRequest(new Request(URL_, { headers: { "x-agent-badge": VALID, "payment-signature": pay(accepted) } }), p, engine, ["payer-binding"]);
    expect(paid.status).toBe(200);
    expect(settles()).toBe(1);
    const body = (await paid.json()) as { resource: string; receipt: { spread: string; pass: { scope: string } | null } };
    expect(body.resource).toBe("p.dispatch-eurr:payer-binding");
    expect(body.receipt.spread).toMatch(/^Paid 0\.25 EURR .*net to publisher 0\.25 EURR/);
  });
});

describe("EURR quote without a badge (r3(13))", () => {
  it("keeps the 403 but shows the EURR price in the body and headers, and says a badge comes first", async () => {
    const { engine } = setup();
    const r = await handlePublisherRequest(new Request(URL_), entry(), engine, ["payer-binding"]);
    expect(r.status).toBe(403);
    expect(r.headers.get("x-herald-quote-only")).toBe("true");
    expect(r.headers.get("x-herald-quote-asset")).toBe("EURR");
    expect(r.headers.get("x-herald-quote-amount")).toBe("0.1");
    expect(r.headers.get("x-herald-quote-payto")).toBe(PAYTO);
    const b = (await r.json()) as Record<string, unknown>;
    expect(b).toMatchObject({ banner: EURR_BANNER, quoteOnly: true, quote: { asset: "EURR", amount: "0.1", amountAtomic: "100000", payTo: PAYTO, quoteOnly: true } });
    expect(b.needsBadge).toMatch(/^A badge is needed before the 402/);
    expect(r.headers.get("PAYMENT-REQUIRED")).toBeNull();
  });
});
