import { describe, expect, it } from "vitest";
import { adultCutoff, ageStatement, buildRequest, checkBinding, parsePresentation, statementLabel } from "@/lib/idproof";
import { attest, challenge, type AttestDeps } from "@/lib/idattest";
import { MemoryIdStore } from "@/lib/idstore";
import { createPersonSource, PERSON_MESSAGES } from "@/lib/identity";
import { fixture } from "./helpers";

type Fx = { credId: string; nonceHex: string; blockHash: string; presentation: unknown };
const fx = fixture<Fx>("id-presentation");
const BADGE = "JyP9YVUwEXJHHMVD1FZNJ";
const OWNER = "4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn";
const NOW = new Date("2026-11-26T15:45:00Z");

describe("request building", () => {
  it("asks for dob at least 18 years before today, and nothing else", () => {
    expect(adultCutoff(NOW)).toBe("20081126");
    expect(ageStatement(NOW)).toEqual([{ type: "AttributeInRange", attributeTag: "dob", lower: "18000101", upper: "20081127" }]);
    const r = buildRequest(BADGE, "ab".repeat(32), NOW);
    expect(r).toMatchObject({ connectionId: "herald", resourceId: `badge:${BADGE}`, requested: ["BlockHash"], network: "Testnet" });
  });
  it("handles leap days", () => {
    expect(adultCutoff(new Date("2028-02-29T10:00:00Z"))).toBe("20100301");
  });
});

describe("parsing a real presentation (recorded fixture, reveals nothing)", () => {
  it("reads the context and the credential", () => {
    const { parsed } = parsePresentation(fx.presentation);
    expect(parsed.nonceHex).toBe(fx.nonceHex);
    expect(parsed.connectionId).toBe("herald");
    expect(parsed.resourceId).toBe(`badge:${BADGE}`);
    expect(parsed.blockHash).toBe(fx.blockHash);
    expect(parsed.credentials).toHaveLength(1);
    expect(parsed.credentials[0]!.credId).toBe(fx.credId);
    expect(statementLabel(parsed)).toBe("dob<=20081125");
    expect(JSON.stringify(fx.presentation)).not.toContain("19900101");
  });
  it("rejects junk", () => {
    expect(() => parsePresentation({ hello: "world" })).toThrow();
  });
});

function input(over: Partial<Parameters<typeof checkBinding>[0]> = {}) {
  return {
    parsed: parsePresentation(fx.presentation).parsed,
    badge: BADGE,
    now: NOW,
    issued: { nonceHex: fx.nonceHex, issuedAt: NOW.getTime() - 60_000, usedAt: null },
    ownerCredIds: ["aa".repeat(48), fx.credId],
    block: { finalized: true, slotTime: new Date(NOW.getTime() - 5 * 60_000) },
    ...over,
  };
}

describe("binding failures", () => {
  it("passes when everything is bound", () => {
    expect(checkBinding(input())).toEqual([]);
  });
  it("wrong badge in ResourceID", () => {
    expect(checkBinding(input({ badge: "JyP9YWaRAYoD7Uj4rKAsi" }))).toContain("wrong_resource");
  });
  it("unknown nonce", () => {
    expect(checkBinding(input({ issued: null }))).toContain("unknown_nonce");
    expect(checkBinding(input({ issued: { nonceHex: "cd".repeat(32), issuedAt: NOW.getTime(), usedAt: null } }))).toContain("unknown_nonce");
  });
  it("reused nonce", () => {
    expect(checkBinding(input({ issued: { nonceHex: fx.nonceHex, issuedAt: NOW.getTime() - 1000, usedAt: NOW.getTime() - 500 } }))).toContain("nonce_reused");
  });
  it("expired nonce", () => {
    expect(checkBinding(input({ issued: { nonceHex: fx.nonceHex, issuedAt: NOW.getTime() - 11 * 60_000, usedAt: null } }))).toContain("nonce_expired");
  });
  it("stale, unfinalized or unknown block", () => {
    expect(checkBinding(input({ block: { finalized: true, slotTime: new Date(NOW.getTime() - 2 * 3600_000) } }))).toContain("block_stale");
    expect(checkBinding(input({ block: { finalized: false, slotTime: NOW } }))).toContain("block_not_final");
    expect(checkBinding(input({ block: null }))).toContain("block_unknown");
  });
  it("credential not on the owner account", () => {
    expect(checkBinding(input({ ownerCredIds: ["aa".repeat(48)] }))).toContain("cred_not_owner");
  });
  it("statement that doesn't prove 18+", () => {
    const p = parsePresentation(fx.presentation).parsed;
    const weak = { ...p, credentials: [{ ...p.credentials[0]!, statement: [{ type: "AttributeInRange", attributeTag: "dob", lower: "18000101", upper: "20150101" }] }] };
    expect(checkBinding(input({ parsed: weak }))).toContain("wrong_statement");
    const other = { ...p, credentials: [{ ...p.credentials[0]!, statement: [{ type: "AttributeInSet", attributeTag: "nationality" }] }] };
    expect(checkBinding(input({ parsed: other }))).toContain("wrong_statement");
  });
});

function deps(over: Partial<AttestDeps> = {}): AttestDeps & { store: MemoryIdStore; verified: () => number } {
  const store = new MemoryIdStore();
  let verified = 0;
  return {
    store,
    verified: () => verified,
    ownerOf: async (b) => (b === BADGE ? OWNER : null),
    ownerCredIds: async () => [fx.credId],
    blockFacts: async () => ({ finalized: true, slotTime: new Date(NOW.getTime() - 60_000) }),
    verify: async () => {
      verified++;
      return { ok: true };
    },
    now: () => NOW,
    ...over,
  } as AttestDeps & { store: MemoryIdStore; verified: () => number };
}

describe("attest flow", () => {
  it("challenge refuses a badge with no active agent", async () => {
    expect((await challenge("JyP9U6SVHZgayqA5XfHfA", deps())).status).toBe(404);
  });
  it("stores an attestation and a nonce can't be used twice", async () => {
    const d = deps();
    d.store.nonces.set(fx.nonceHex, { nonceHex: fx.nonceHex, badge: BADGE, issuedAt: NOW.getTime() - 30_000, usedAt: null });
    const r = await attest(BADGE, fx.presentation, d);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ attested: true, statement: "dob<=20081125", reverified: true });
    expect((await d.store.getAttestation(BADGE))?.ownerAccount).toBe(OWNER);
    const again = await attest(BADGE, fx.presentation, d);
    expect(again.status).toBe(403);
    expect(again.body).toMatchObject({ error: "nonce_reused" });
    expect(d.verified()).toBe(1);
  });
  it("a nonce issued for another badge doesn't count", async () => {
    const d = deps();
    d.store.nonces.set(fx.nonceHex, { nonceHex: fx.nonceHex, badge: "JyP9YWaRAYoD7Uj4rKAsi", issuedAt: NOW.getTime(), usedAt: null });
    const r = await attest(BADGE, fx.presentation, d);
    expect(r.body).toMatchObject({ attested: false, error: "unknown_nonce" });
  });
  it("a proof that fails the on-chain check is refused and not stored", async () => {
    const d = deps({ verify: async () => ({ ok: false, error: "invalid proof" }) });
    d.store.nonces.set(fx.nonceHex, { nonceHex: fx.nonceHex, badge: BADGE, issuedAt: NOW.getTime(), usedAt: null });
    expect((await attest(BADGE, fx.presentation, d)).body).toMatchObject({ attested: false, error: "proof_invalid" });
    expect(await d.store.getAttestation(BADGE)).toBeNull();
  });
  it("chain unreachable is a 503, not a refusal", async () => {
    const d = deps({ ownerCredIds: async () => Promise.reject(new Error("UNAVAILABLE")) });
    expect((await attest(BADGE, fx.presentation, d)).status).toBe(503);
  });
});

describe("step 6 person source", () => {
  const att = { badge: BADGE, ownerAccount: OWNER, statement: "dob<=20081125", verifiedAt: NOW.toISOString(), blockHash: fx.blockHash, presentation: fx.presentation, anchorTx: null, expiresAt: new Date(NOW.getTime() + 86400_000).toISOString() };
  it("passes with the proof and live re-verification", async () => {
    const s = createPersonSource({ getAttestation: async () => att, reverify: async () => true, now: () => NOW.getTime() });
    expect(await s.lookup(OWNER, BADGE)).toMatchObject({ status: "pass", proof: { statement: "dob<=20081125", reverified: true } });
  });
  it("no attestation", async () => {
    const s = createPersonSource({ getAttestation: async () => null, reverify: async () => true });
    expect(await s.lookup(OWNER, BADGE)).toMatchObject({ status: "fail", reason: PERSON_MESSAGES.none });
  });
  it("expired attestation", async () => {
    const s = createPersonSource({ getAttestation: async () => ({ ...att, expiresAt: "2026-01-01T00:00:00Z" }), reverify: async () => true, now: () => NOW.getTime() });
    expect(await s.lookup(OWNER, BADGE)).toMatchObject({ status: "fail", why: "expired" });
  });
  it("badge changed owner since the proof", async () => {
    const s = createPersonSource({ getAttestation: async () => att, reverify: async () => true, now: () => NOW.getTime() });
    expect(await s.lookup("4U3Sein9yRniCdFMrAW3SVYeGw4CVT2PMwUM4Pu1FwdmahBYhm", BADGE)).toMatchObject({ status: "fail", why: "owner_changed" });
  });
  it("proof no longer verifies", async () => {
    const s = createPersonSource({ getAttestation: async () => att, reverify: async () => false, now: () => NOW.getTime() });
    expect(await s.lookup(OWNER, BADGE)).toMatchObject({ status: "fail", why: "reverify_failed" });
  });
  it("chain unreachable for re-verification still passes, with reverified null", async () => {
    const s = createPersonSource({ getAttestation: async () => att, reverify: async () => null, now: () => NOW.getTime() });
    expect(await s.lookup(OWNER, BADGE)).toMatchObject({ status: "pass", proof: { reverified: null } });
  });
});

describe("re-verification cache", () => {
  it("caches only a success, and re-checks after a failure or an unreachable chain", async () => {
    const att = { badge: BADGE, ownerAccount: OWNER, statement: "dob<=20081125", verifiedAt: NOW.toISOString(), blockHash: fx.blockHash, presentation: fx.presentation, anchorTx: null, expiresAt: new Date(NOW.getTime() + 86400_000).toISOString() };
    const answers: (boolean | null)[] = [null, true, true];
    let calls = 0;
    const s = createPersonSource({ getAttestation: async () => att, reverify: async () => answers[calls++]!, now: () => NOW.getTime() });
    expect((await s.lookup(OWNER, BADGE)).status).toBe("pass"); // null: source says pass, door maps to skip
    await s.lookup(OWNER, BADGE); // true: cached
    await s.lookup(OWNER, BADGE); // served from cache
    expect(calls).toBe(2);
  });
});
