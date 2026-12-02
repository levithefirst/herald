import { beforeEach, describe, expect, it } from "vitest";
import { badgeFromCard, clearBadgeCache, parseBadge, publicVerdict, REASONS, runFreeChecks, assertFetchableUrl } from "@/lib/badge";
import { BROKEN, fakeDeps, NOT_FOUND, REVOKED, UNTRUSTED, VALID, fixture } from "./helpers";

beforeEach(() => clearBadgeCache());

describe("parseBadge", () => {
  it("parses short and CAIP-19 forms", () => {
    expect(parseBadge(VALID).contract.index).toBe(12802n);
    const c = parseBadge(`ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:${VALID}`);
    expect(c.short).toBe(VALID);
  });
  it("rejects junk", () => {
    expect(() => parseBadge("hello world")).toThrow();
    expect(() => parseBadge("0OIl")).toThrow();
    expect(() => parseBadge("ccd:abc:def")).toThrow();
  });
});

describe("badgeFromCard", () => {
  it("reads the A2A extension", () => {
    const card = JSON.parse(Buffer.from(fixture<{ bytes_b64: string }>("card-valid").bytes_b64, "base64").toString());
    expect(badgeFromCard(card)).toMatch(/cis-2:JyP9YSCVSSoVnymrwPth6$/);
  });
  it("falls back to the legacy top-level block", () => {
    expect(badgeFromCard({ concordium: { tokenAddress: VALID } })).toBe(VALID);
  });
  it("returns null when there is no badge", () => {
    expect(badgeFromCard({ name: "x" })).toBeNull();
  });
});

describe("runFreeChecks: every refusal reason", () => {
  it("step 1: no badge", async () => {
    const v = await runFreeChecks({}, fakeDeps());
    expect(v.passed).toBe(false);
    expect(v.reasons).toEqual([REASONS.noBadge]);
    expect(v.checks.at(-1)).toMatchObject({ step: 1, status: "fail" });
  });
  it("step 2: not a badge", async () => {
    const v = await runFreeChecks({ badge: "not-a-badge!" }, fakeDeps());
    expect(v.reasons).toEqual([REASONS.notABadge]);
  });
  it("step 2: untrusted registry", async () => {
    const v = await runFreeChecks({ badge: UNTRUSTED }, fakeDeps());
    expect(v.reasons).toEqual([REASONS.untrusted]);
    expect(v.checks.at(-1)?.evidence?.contract).toBe("<9999,0>");
  });
  it("step 2: right registry, wrong chain", async () => {
    const v = await runFreeChecks({ badge: `ccd:9dd9ca4d19e9393877d2c44b70f89acb/cis-2:${VALID}` }, fakeDeps());
    expect(v.reasons).toEqual([REASONS.untrusted]);
  });
  it("step 3: no agent (registry answers 200 with on_chain_agent_found=false)", async () => {
    const v = await runFreeChecks({ badge: NOT_FOUND }, fakeDeps());
    expect(v.reasons).toEqual([REASONS.noAgent]);
  });
  it("step 3: no agent (HTTP 404)", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ httpStatus: 404 }));
    expect(v.reasons).toEqual([REASONS.noAgent]);
  });
  it("step 3: revoked (status_active=false)", async () => {
    const v = await runFreeChecks({ badge: REVOKED }, fakeDeps());
    expect(v.reasons).toEqual([REASONS.revoked]);
  });
  it("step 3: revoked (HTTP 409)", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ httpStatus: 409 }));
    expect(v.reasons).toEqual([REASONS.revoked]);
  });
  it("step 3: registry down fails closed", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ registryDown: true }));
    expect(v.passed).toBe(false);
    expect(v.reasons).toEqual([REASONS.registryDown]);
  });
  it("step 4: card swapped (live fixture JyP9TtQC3HCNrTYR3sc2T: 404 + hash mismatch)", async () => {
    const v = await runFreeChecks({ badge: BROKEN }, fakeDeps());
    expect(v.reasons).toEqual([REASONS.cardChanged]);
    const ev = v.checks.at(-1)?.evidence;
    expect(ev?.onChainHash).toBe("e1299b4e1de23375342f4d2de6d19858d5d02217b4a87a526aa06deb539fc1fc");
  });
  it("step 4: Herald's own re-hash disagrees with the registry", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ cardBytes: new TextEncoder().encode('{"tampered":true}') }));
    expect(v.reasons).toEqual([REASONS.cardChanged]);
    expect(v.checks.at(-1)?.evidence?.heraldHash).not.toBe(v.checks.at(-1)?.evidence?.onChainHash);
  });
  it("step 4: Herald can't fetch the card", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ cardBytes: null }));
    expect(v.reasons).toEqual([REASONS.cardUnreadable]);
  });
  it("step 6: nobody has proved a person stands behind the badge", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ identity: { status: "fail", reason: REASONS.noPerson, why: "no_attestation" } }));
    expect(v.reasons).toEqual([REASONS.noPerson]);
    expect(v.checks.at(-1)?.evidence?.howToProve).toMatch(/^\/prove\/[1-9A-HJ-NP-Za-km-z]+$/);
  });
  it("step 6: chain unreachable is a visible skip, never a pass", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ identity: { status: "skip", reason: "Couldn't reach the chain for the IdP name." } }));
    expect(v.checks.find((c) => c.id === "person")?.status).toBe("skip");
    expect(v.idpName).toBeNull();
  });
});

describe("runFreeChecks: a good badge", () => {
  it("passes 1 to 7, shows the proof, keeps the owner server-side", async () => {
    const seen: number[] = [];
    const v = await runFreeChecks({ badge: VALID }, fakeDeps(), (c) => {
      seen.push(c.step);
    });
    expect(v.passed).toBe(true);
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(v.idpName).toBe("Concordium testnet IP");
    const person = v.checks.find((c) => c.id === "person")!;
    expect(person.detail).toContain("A real person, over 18, birthday never shown, stands behind this agent: its owner proved it once with Concordium ID");
    expect(person.evidence).toMatchObject({ proof: "dob<=20081126", reverified: true, attestation: `/api/id/attestation/${VALID}` });
    expect(v.expectedPayer).toBe("45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6");
    expect(v.expectedPayerSource).toBe("agentWallet");
    const pub = JSON.stringify(publicVerdict(v));
    expect(pub).not.toContain("45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6");
    const card = v.checks.find((c) => c.id === "card")!;
    expect(card.evidence?.heraldHash).toBe(card.evidence?.onChainHash);
  });
  it("accepts a badge read from an X-Agent-Card URL", async () => {
    const url = fixture<{ url: string }>("card-valid").url;
    const v = await runFreeChecks({ cardUrl: url }, fakeDeps());
    expect(v.passed).toBe(true);
    expect(v.badge).toBe(VALID);
  });
});

describe("step 6, Linked key (CIS-8)", () => {
  it("not linked: passes as information", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps());
    expect(v.checks.find((c) => c.id === "linked")).toMatchObject({ step: 6, status: "pass", evidence: { linked: false } });
    // r3(8): says linking is optional and points at the on-chain example.
    expect(v.checks.find((c) => c.id === "linked")!.detail).toBe("Not linked to a key elsewhere. Linking is optional; badge JyP9Yc3ppgHrG6uzTNRAd shows one linked to an Ethereum key (CIS-8).");
  });
  it("linked and active on the owner's account: shows the Ethereum address", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ linked: "ok" }));
    const c = v.checks.find((x) => x.id === "linked")!;
    expect(c.status).toBe("pass");
    expect(c.detail).toMatch(/^Also runs as 0x[0-9a-fA-F]{4}…[0-9a-fA-F]{4} on Ethereum \(CIS-8, signature-checked on chain\)\.$/);
    expect(v.linkedAddress).toMatch(/^0x[0-9a-fA-F]{40}$/);
    expect(v.passed).toBe(true);
  });
  it("registration belongs to a different account: refused", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ linked: "mismatch" }));
    expect(v.passed).toBe(false);
    expect(v.checks.at(-1)).toMatchObject({ id: "linked", status: "fail", evidence: { why: "account_mismatch" } });
  });
  it("registration revoked: refused", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ linked: "revoked" }));
    expect(v.checks.at(-1)).toMatchObject({ id: "linked", status: "fail", evidence: { why: "revoked" } });
  });
  it("registration gone: refused", async () => {
    const v = await runFreeChecks({ badge: VALID }, fakeDeps({ linked: "gone" }));
    expect(v.checks.at(-1)).toMatchObject({ id: "linked", status: "fail", evidence: { why: "not_registered" } });
  });
});

describe("assertFetchableUrl", () => {
  it("blocks private and non-https targets", () => {
    for (const u of ["http://example.com/x", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.1/x", "https://192.168.1.1/x", "https://[::1]/x"]) {
      expect(() => assertFetchableUrl(u)).toThrow();
    }
    expect(() => assertFetchableUrl("https://example.com/card.json")).not.toThrow();
  });
});

describe("ethAddress", () => {
  it("derives the same address from compressed and uncompressed keys", async () => {
    const { ethAddress } = await import("@/lib/linkedkey");
    const u = "0433426920a04b9329f3757ea3d792213e3dd664f1643b114cbb59bfb567516c56e08f91644ccf77aeb64e513d937d1e5dc3acc9e7b03afe0932360945f3e4bdc8";
    const c = "0233426920a04b9329f3757ea3d792213e3dd664f1643b114cbb59bfb567516c56";
    expect(ethAddress(u)).toBe(ethAddress(c));
    expect(ethAddress("zz")).toBeNull();
  });
});
