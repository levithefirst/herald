import { beforeEach, describe, expect, it } from "vitest";
import { x402ResourceServer } from "@x402/core/server";
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { pricing, paidLine } from "@/lib/pricing";
import { issuePass, MemoryPassStore, verifyPass } from "@/lib/pass";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache, REASONS } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import { fakeDeps, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";
const SPONSOR = "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X";
const PAYTO = "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6";
const SECRET = "test-secret-not-real-0123456789abcdef";

describe("price guard", () => {
  it("defaults to 7 CCD, above the measured 5.197665 CCD sponsored fee", () => {
    const p = pricing({});
    expect(p).toMatchObject({ asset: "CCD", atomic: "7000000", ok: true, display: "7 CCD", perRequestDisplay: "0.14 CCD" });
  });
  it("refuses a price below the fee floor x 1.2", () => {
    const p = pricing({ HERALD_PRICE_MICROCCD: "1000000" });
    expect(p.ok).toBe(false);
    expect(p.error).toMatch(/below the sponsored-fee floor/);
    expect(pricing({ HERALD_PRICE_MICROCCD: "6240000" }).ok).toBe(true); // exactly 5.2 x 1.2
    expect(pricing({ HERALD_PRICE_MICROCCD: "6239999" }).ok).toBe(false);
  });
  it("EURR needs an explicit atomic price and isn't compared with the CCD floor", () => {
    expect(pricing({ HERALD_PRICE_ASSET: "EURR" }).ok).toBe(false);
    expect(pricing({ HERALD_PRICE_ASSET: "EURR", HERALD_PRICE_ATOMIC: "150000" })).toMatchObject({ ok: true, asset: "EURR", atomic: "150000" });
    expect(pricing({ HERALD_PRICE_ASSET: "HTUSD", HERALD_PRICE_ATOMIC: "150000" })).toMatchObject({ ok: true, asset: "HTUSD", display: "0.15 HTUSD" });
    expect(pricing({ HERALD_PRICE_ASSET: "DOGE" }).ok).toBe(false);
  });
  it("writes the honest line next to every explorer link", () => {
    expect(paidLine({ priceAtomic: "7000000", asset: "CCD", sponsorFeeMicroCcd: "5197665", measured: false, maxUses: 50, unit: "articles" })).toBe(
      "Paid 7 CCD; the fee Herald sponsored was 5.20 CCD; this pass covers 50 articles.",
    );
  });
});

describe("pass token", () => {
  const base = { badge: VALID, wallet: WALLET, scope: "crawl", tx: "ab".repeat(32) };
  it("verifies, and rejects a tampered, expired, wrong-scope or wrong-badge pass", () => {
    const { token } = issuePass({ ...base, now: 1_000_000 }, SECRET);
    expect(verifyPass(token, SECRET, { scope: "crawl", badge: VALID, now: 1_000_001 }).ok).toBe(true);
    // Tamper with the claims (changing the signature's last base64 character can hit padding bits only).
    const [p0, body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body!, "base64url").toString()), max: 5000 })).toString("base64url");
    expect(verifyPass(`${p0}.${forged}.${sig}`, SECRET, { scope: "crawl", badge: VALID, now: 1_000_001 })).toMatchObject({ ok: false, why: "bad_signature" });
    expect(verifyPass(token, "other-secret-0123456789", { scope: "crawl", badge: VALID, now: 1_000_001 })).toMatchObject({ ok: false, why: "bad_signature" });
    expect(verifyPass(token, SECRET, { scope: "crawl", badge: VALID, now: 1_000_000 + 16 * 60_000 })).toMatchObject({ ok: false, why: "expired" });
    expect(verifyPass(token, SECRET, { scope: "door", badge: VALID, now: 1_000_001 })).toMatchObject({ ok: false, why: "wrong_scope" });
    expect(verifyPass(token, SECRET, { scope: "crawl", badge: "JyP9OTHER", now: 1_000_001 })).toMatchObject({ ok: false, why: "wrong_badge" });
  });
  it("counts uses and runs out", async () => {
    const st = new MemoryPassStore();
    const { claims } = issuePass({ ...base, max: 2 }, SECRET);
    expect(await st.use(claims)).toBe(1);
    expect(await st.use(claims)).toBe(0);
    expect(await st.use(claims)).toBe(-1);
  });
});

function door(opts: { revoked?: boolean; maxUses?: number; asset?: string } = {}) {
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
        return { success: true, transaction: `${settles}`.padStart(64, "c"), network: NETWORK };
      },
    }).register(NETWORK, new ServerScheme()),
  );
  const store = new MemoryPassStore();
  const deps: DoorDeps = {
    badge: fakeDeps(opts.revoked ? { httpStatus: 409 } : {}),
    resourceServer: async () => {
      await rs.initialize();
      return rs;
    },
    resources: { "crawl:payer-binding": { description: "t", produce: async () => ({ text: "full" }) }, "crawl:fast-lane": { description: "t2", produce: async () => ({ text: "full2" }) } },
    payTo: PAYTO,
    priceMicroCcd: opts.asset === "EURR" ? "150000" : "7000000",
    priceAsset: opts.asset ?? "CCD",
    priceGuard: { ok: true },
    pass: { secret: SECRET, store, minutes: 15, maxUses: opts.maxUses ?? 50 },
    record: async () => true,
    settleFacts: async () => ({ senderCostMicroCcd: "0", sponsor: SPONSOR, sponsorCostMicroCcd: "5197665" }),
  };
  return { deps, settles: () => settles };
}

const req = (resource: string, headers: Record<string, string>) => ({ resource, url: `https://h/api/crawl/${resource.split(":")[1]}`, source: "test", headers });

function pay(accepted: PaymentRequirements): string {
  const p: PaymentPayload = {
    x402Version: 2,
    accepted,
    payload: { signedTransaction: { version: 1, header: { sender: WALLET, nonce: 1, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } }, payload: { type: "transfer", toAddress: PAYTO, amount: accepted.amount }, signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} } } },
  };
  return encodePaymentSignatureHeader(p);
}

async function buyPass(d: ReturnType<typeof door>) {
  const first = await knock(req("crawl:payer-binding", { "x-agent-badge": VALID }), d.deps);
  const accepted = decodePaymentRequiredHeader(first.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
  return knock(req("crawl:payer-binding", { "x-agent-badge": VALID, "payment-signature": pay(accepted) }), d.deps);
}

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
});

describe("pay once, then the pass", () => {
  it("a 7 CCD payment returns a pass and the honest paid line; the next request is admitted with no new transaction", async () => {
    const d = door();
    const paid = await buyPass(d);
    expect(paid.status).toBe(200);
    expect(d.settles()).toBe(1);
    const token = paid.headers["X-Herald-Pass"]!;
    expect(token).toMatch(/^hp1\./);
    expect((paid.body.receipt as { paid: string }).paid).toBe("Paid 7 CCD; the fee Herald sponsored was 5.20 CCD; this pass covers 50 articles.");
    const again = await knock(req("crawl:fast-lane", { "x-agent-badge": VALID, "x-herald-pass": token }), d.deps);
    expect(again.status).toBe(200);
    expect(again.body.via).toBe("pass");
    expect(d.settles()).toBe(1);
    const pay8 = (again.body.checks as { id: string; detail?: string }[]).find((c) => c.id === "payment");
    expect(pay8?.detail).toBe("Pass reused, no new payment.");
    expect(again.headers["x-herald-pass-remaining"]).toBe("48");
  });
  it("the pass dies when the badge is revoked (free checks re-run on every use)", async () => {
    const d = door();
    const token = (await buyPass(d)).headers["X-Herald-Pass"]!;
    clearBadgeCache();
    const revoked = door({ revoked: true });
    revoked.deps.pass = d.deps.pass;
    const r = await knock(req("crawl:fast-lane", { "x-agent-badge": VALID, "x-herald-pass": token }), revoked.deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.revoked]);
  });
  it("a pass for the crawl scope doesn't open the headline door", async () => {
    const d = door();
    const token = (await buyPass(d)).headers["X-Herald-Pass"]!;
    d.deps.resources.headline = { description: "h", produce: async () => ({}) };
    const r = await knock({ resource: "headline", url: "https://h/api/door/headline", source: "test", headers: { "x-agent-badge": VALID, "x-herald-pass": token } }, d.deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual(["That pass is for a different part of this site."]);
  });
  it("a used-up pass asks for payment again (403 with a clear reason)", async () => {
    const d = door({ maxUses: 1 });
    const token = (await buyPass(d)).headers["X-Herald-Pass"]!;
    const r = await knock(req("crawl:fast-lane", { "x-agent-badge": VALID, "x-herald-pass": token }), d.deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual(["That pass is used up. Pay again for a new one."]);
  });
  it("price guard closes the paid door before asking for money", async () => {
    const d = door();
    d.deps.priceGuard = { ok: false, error: "Price 1 CCD is below the sponsored-fee floor." };
    const r = await knock(req("crawl:payer-binding", { "x-agent-badge": VALID }), d.deps);
    expect(r.status).toBe(503);
    expect(r.headers["PAYMENT-REQUIRED"]).toBeUndefined();
  });
  it("EURR: the 402 asks for the PLT in atomic units", async () => {
    const d = door({ asset: "EURR" });
    const r = await knock(req("crawl:payer-binding", { "x-agent-badge": VALID }), d.deps);
    expect(r.status).toBe(402);
    const a = decodePaymentRequiredHeader(r.headers["PAYMENT-REQUIRED"]!).accepts[0]!;
    expect(a).toMatchObject({ asset: "EURR", amount: "150000", payTo: PAYTO, network: NETWORK });
  });
});
