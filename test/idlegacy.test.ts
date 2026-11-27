import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkLegacyBinding, isLegacyPresentation, parseLegacy, walletChallenge, walletStatements } from "@/lib/idlegacy";
import { attest, challenge, type AttestDeps } from "@/lib/idattest";
import { MemoryIdStore } from "@/lib/idstore";

const FIX = JSON.parse(readFileSync("test/fixtures/legacy-vp-visitor-badged.json", "utf8"));
const CRED = "a1e3661db0dc653853de6e67ef85484831b55d52120ae78f205d1ebc6930a2f82fd469a4efc54eaf9a3eda9a33581522";
const BADGE = "JyP9YVUwEXJHHMVD1FZNJ";
const OWNER = "3kBx2h5Y2veb4hZgAJWPrr8RyQESKm5TjzF3ti1QQ4VSYLwK1G";
const NOW = new Date("2026-11-26T20:00:00Z");

function deps(over: Partial<AttestDeps> = {}) {
  const store = new MemoryIdStore();
  const d: AttestDeps = {
    store,
    ownerOf: async () => OWNER,
    ownerCredIds: async () => [CRED],
    blockFacts: async () => null,
    verify: async () => ({ ok: false, error: "not used" }),
    verifyLegacy: async () => ({ ok: true, blockHash: "b".repeat(64) }),
    now: () => NOW,
    ...over,
  };
  return { d, store };
}

/** The fixture with its challenge set to what Herald derives for this nonce and badge. */
function bound(nonce: string, badge = BADGE) {
  return { ...FIX, presentationContext: walletChallenge(nonce, badge) };
}

describe("Concordium Browser Wallet proofs (web3-id legacy format)", () => {
  it("parses the recorded fixture: one account credential, a dob range, no birthday", () => {
    expect(isLegacyPresentation(FIX)).toBe(true);
    const { parsed } = parseLegacy(FIX);
    expect(parsed.credentials).toHaveLength(1);
    expect(parsed.credentials[0]!.credId).toBe(CRED);
    expect(parsed.credentials[0]!.statement[0]).toMatchObject({ type: "AttributeInRange", attributeTag: "dob", lower: "18000101", upper: "20081126" });
    expect(JSON.stringify(FIX)).not.toMatch(/"revealed|attributeValue|"value"/i);
  });

  it("derives the challenge from the nonce and badge, so a proof can't be moved to another badge", () => {
    const n = "11".repeat(32);
    expect(walletChallenge(n, BADGE)).toMatch(/^[0-9a-f]{64}$/);
    expect(walletChallenge(n, BADGE)).not.toBe(walletChallenge(n, "OtherBadge123"));
    expect(walletStatements(NOW, [0])[0]).toMatchObject({ idQualifier: { type: "cred", issuers: [0] } });
  });

  it("challenge returns the wallet challenge and statements", async () => {
    const { d } = deps({ issuers: async () => [0] });
    const r = await challenge(BADGE, d);
    expect(r.status).toBe(200);
    const b = r.body as { nonce: string; wallet: { challenge: string } };
    expect(b.wallet.challenge).toBe(walletChallenge(b.nonce, BADGE));
  });

  it("accepts a bound proof and stores it as web3id-v0", async () => {
    const { d, store } = deps();
    const n = await store.issue(BADGE, NOW.getTime() - 60_000);
    const r = await attest(BADGE, bound(n.nonceHex), d, n.nonceHex);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ attested: true, format: "web3id-v0", statement: "dob<=20081125" });
    expect((await store.getAttestation(BADGE))?.format).toBe("web3id-v0");
  });

  it("refuses the wrong challenge (the fixture's fixed test challenge)", async () => {
    const { d, store } = deps();
    const n = await store.issue(BADGE, NOW.getTime());
    const r = await attest(BADGE, FIX, d, n.nonceHex);
    expect(r.status).toBe(403);
    expect(r.body).toMatchObject({ attested: false, failures: ["wrong_challenge"] });
  });

  it("refuses a proof made for another badge", async () => {
    const { d, store } = deps();
    const n = await store.issue(BADGE, NOW.getTime());
    const r = await attest(BADGE, bound(n.nonceHex, "OtherBadge123"), d, n.nonceHex);
    expect(r.body).toMatchObject({ failures: ["wrong_challenge"] });
  });

  it("refuses the wrong owner", async () => {
    const { d, store } = deps({ ownerCredIds: async () => ["ff".repeat(48)] });
    const n = await store.issue(BADGE, NOW.getTime());
    const r = await attest(BADGE, bound(n.nonceHex), d, n.nonceHex);
    expect(r.body).toMatchObject({ failures: ["cred_not_owner"] });
  });

  it("refuses an expired nonce", async () => {
    const { d, store } = deps();
    const n = await store.issue(BADGE, NOW.getTime() - 11 * 60_000);
    const r = await attest(BADGE, bound(n.nonceHex), d, n.nonceHex);
    expect(r.body).toMatchObject({ failures: ["nonce_expired"] });
  });

  it("refuses an unknown or reused nonce", async () => {
    const { d, store } = deps();
    const fake = "22".repeat(32);
    expect((await attest(BADGE, bound(fake), d, fake)).body).toMatchObject({ failures: ["unknown_nonce"] });
    const n = await store.issue(BADGE, NOW.getTime());
    expect((await attest(BADGE, bound(n.nonceHex), d, n.nonceHex)).status).toBe(200);
    expect((await attest(BADGE, bound(n.nonceHex), d, n.nonceHex)).body).toMatchObject({ failures: ["nonce_reused"] });
  });

  it("refuses when the chain check fails, and stores nothing", async () => {
    const { d, store } = deps({ verifyLegacy: async () => ({ ok: false, error: "bad proof" }) });
    const n = await store.issue(BADGE, NOW.getTime());
    const r = await attest(BADGE, bound(n.nonceHex), d, n.nonceHex);
    expect(r).toMatchObject({ status: 403, body: { error: "proof_invalid" } });
    expect(await store.getAttestation(BADGE)).toBeNull();
  });

  it("the binding check alone lists every failure", () => {
    const { parsed } = parseLegacy(FIX);
    const f = checkLegacyBinding({ parsed, badge: BADGE, now: NOW, nonceHex: null, issued: null, ownerCredIds: [] });
    expect(f).toEqual(expect.arrayContaining(["unknown_nonce", "wrong_challenge", "cred_not_owner"]));
  });
});
