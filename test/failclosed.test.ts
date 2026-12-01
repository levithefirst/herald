import { beforeEach, describe, expect, it } from "vitest";
import { x402ResourceServer } from "@x402/core/server";
import { encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentRequirements } from "@x402/core/types";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache, publicVerdict, REASONS, runFreeChecks } from "@/lib/badge";
import { NETWORK, withBindingHooks } from "@/lib/x402";
import { issuePass, MemoryPassStore } from "@/lib/pass";
import type { PersonResult } from "@/lib/identity";
import { fakeDeps, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";
const SPONSOR = "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X";
const PAYTO = "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6";
const SECRET = "test-secret-not-real-0123456789abcdef";

const unverified: PersonResult = {
  status: "pass",
  idpName: null,
  proof: { statement: "dob<=20081125", verifiedAt: "2026-11-26T15:00:00.000Z", expiresAt: "2026-12-26T15:00:00.000Z", blockHash: "ab".repeat(32), reverified: null, anchorTx: null },
};

function setup() {
  const calls = { verify: 0, settle: 0 };
  const rs = withBindingHooks(
    new x402ResourceServer({
      async getSupported() {
        return { kinds: [{ x402Version: 2, scheme: "exact", network: NETWORK, extra: { feePayer: SPONSOR } }], extensions: [], signers: {} };
      },
      async verify() {
        calls.verify++;
        return { isValid: true, payer: WALLET };
      },
      async settle() {
        calls.settle++;
        return { success: true, transaction: "cd".repeat(32), network: NETWORK };
      },
    }).register(NETWORK, new ServerScheme()),
  );
  const deps: DoorDeps = {
    badge: fakeDeps({ identity: unverified }),
    resourceServer: async () => {
      await rs.initialize();
      return rs;
    },
    resources: { "crawl:payer-binding": { description: "t", produce: async () => ({ text: "full" }) } },
    payTo: PAYTO,
    priceMicroCcd: "7000000",
    priceGuard: { ok: true },
    pass: { secret: SECRET, store: new MemoryPassStore(), minutes: 15, maxUses: 50 },
    record: async () => true,
  };
  return { deps, calls };
}

const req = (headers: Record<string, string>) => ({ resource: "crawl:payer-binding", url: "https://h/api/crawl/payer-binding", source: "test", headers });

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
});

describe("fail closed when the Concordium ID proof can't be re-verified", () => {
  it("knock before the 402: refused with the plain reason, no payment asked", async () => {
    const { deps } = setup();
    const r = await knock(req({ "x-agent-badge": VALID }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.reverifyDown]);
    expect(r.headers["PAYMENT-REQUIRED"]).toBeUndefined();
  });
  it("settle: a signed payment is refused before verify or settle are called", async () => {
    const { deps, calls } = setup();
    const accepted: PaymentRequirements = { scheme: "exact", network: NETWORK, asset: "CCD", amount: "7000000", payTo: PAYTO, maxTimeoutSeconds: 300, extra: { feePayer: SPONSOR } };
    const sig = encodePaymentSignatureHeader({ x402Version: 2, accepted, payload: { signedTransaction: { version: 1, header: { sender: WALLET, nonce: 1, expiry: Math.floor(Date.now() / 1000) + 120, numSignatures: 1, sponsor: { address: SPONSOR, numSignatures: 1 } }, payload: { type: "transfer", toAddress: PAYTO, amount: "7000000" }, signatures: { sender: { "0": { "0": "aa" } }, sponsor: {} } } } });
    const r = await knock(req({ "x-agent-badge": VALID, "payment-signature": sig }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.reverifyDown]);
    expect(calls).toEqual({ verify: 0, settle: 0 });
  });
  it("pass reuse: a valid pass is refused too", async () => {
    const { deps } = setup();
    const { token } = issuePass({ badge: VALID, wallet: WALLET, scope: "crawl", tx: "ab".repeat(32) }, SECRET);
    const r = await knock(req({ "x-agent-badge": VALID, "x-herald-pass": token }), deps);
    expect(r.status).toBe(403);
    expect(r.body.reasons).toEqual([REASONS.reverifyDown]);
  });
  it("free check: shown as a warning (skip), verdict 'warn', never 'pass'", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ identity: unverified }));
    const person = v.checks.find((c) => c.id === "person")!;
    expect(person.status).toBe("skip");
    expect(person.evidence?.reverified).toBeNull();
    const pub = publicVerdict(v);
    expect(pub.verdict).toBe("warn");
    expect(pub.warnings[0]).toMatch(/couldn't re-check it against the chain/);
  });
  it("a re-verified proof still passes everywhere", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps());
    expect(publicVerdict(v).verdict).toBe("pass");
  });
});
