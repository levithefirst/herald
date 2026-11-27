import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AccountAddress, SequenceNumber } from "@concordium/web-sdk";
import { ANCHOR_MAX_BYTES, anchorAttestation, anchorData, anchorText, cborText, presentationHash } from "@/lib/anchor";
import { buildRegisterData } from "@/lib/signing";
import { MemoryIdStore, type Attestation } from "@/lib/idstore";
import { createPersonSource } from "@/lib/identity";

const VP = JSON.parse(readFileSync("test/fixtures/legacy-vp-visitor-badged.json", "utf8"));
const BADGE = "JyP9YVUwEXJHHMVD1FZNJ";
const OWNER = "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB";

function row(over: Partial<Attestation> = {}): Attestation {
  return {
    badge: BADGE,
    ownerAccount: OWNER,
    statement: "dob<=20081126",
    verifiedAt: "2026-11-26T20:00:00.000Z",
    blockHash: "b".repeat(64),
    presentation: VP,
    anchorTx: null,
    expiresAt: "2099-01-01T00:00:00.000Z",
    format: "web3id-v0",
    ...over,
  };
}

describe("attestation anchor payload", () => {
  it("is herald:attest:v1:<badge>:<sha256> as CBOR text, well under 256 bytes", () => {
    const t = anchorText(BADGE, VP);
    expect(t).toBe(`herald:attest:v1:${BADGE}:${presentationHash(VP)}`);
    expect(presentationHash(VP)).toMatch(/^[0-9a-f]{64}$/);
    const d = anchorData(BADGE, VP);
    expect(d.length).toBeLessThanOrEqual(ANCHOR_MAX_BYTES);
    expect(d[0]).toBe(0x78); // CBOR text, 1-byte length
    expect(d[1]).toBe(Buffer.byteLength(t));
    expect(d.subarray(2).toString("utf8")).toBe(t);
  });

  it("encodes short and long CBOR text heads", () => {
    expect(cborText("abc")[0]).toBe(0x63);
    expect(cborText("x".repeat(300)).subarray(0, 3)).toEqual(Buffer.from([0x79, 0x01, 0x2c]));
  });

  it("refuses a payload over 256 bytes (never sends it)", () => {
    expect(() => anchorData("x".repeat(200), VP)).toThrow(/over 256/);
    const addr = AccountAddress.fromBase58(OWNER);
    expect(() => buildRegisterData(Buffer.alloc(257), addr, SequenceNumber.create(1n))).toThrow(/over 256/);
    expect(buildRegisterData(anchorData(BADGE, VP), addr, SequenceNumber.create(1n))).toBeTruthy();
  });
});

describe("anchoring never fails the door", () => {
  it("a failed send leaves the row pending; a later success stores the tx", async () => {
    const store = new MemoryIdStore();
    await store.saveAttestation(row());
    const save = (b: string, v: string, tx: string) => store.setAnchor(b, v, tx);
    const failed = await anchorAttestation(row(), { send: async () => Promise.reject(new Error("wallet-proxy 503")), save });
    expect(failed).toEqual({ status: "pending", reason: "wallet-proxy 503" });
    expect((await store.getAttestation(BADGE))!.anchorTx).toBeNull();
    const rejected = await anchorAttestation(row(), { send: async () => ({ txHash: "c".repeat(64), outcome: "rejected" }), save });
    expect(rejected.status).toBe("pending");
    expect((await store.listUnanchored()).length).toBe(1);
    const ok = await anchorAttestation(row(), { send: async () => ({ txHash: "a".repeat(64), outcome: "success" }), save });
    expect(ok).toEqual({ status: "anchored", txHash: "a".repeat(64) });
    expect((await store.getAttestation(BADGE))!.anchorTx).toBe("a".repeat(64));
    expect(await store.listUnanchored()).toEqual([]);
  });

  it("doesn't overwrite a newer attestation for the same badge", async () => {
    const store = new MemoryIdStore();
    await store.saveAttestation(row({ verifiedAt: "2026-11-27T10:00:00.000Z" }));
    await store.setAnchor(BADGE, "2026-11-26T20:00:00.000Z", "d".repeat(64));
    expect((await store.getAttestation(BADGE))!.anchorTx).toBeNull();
  });

  it("step 7 passes with no anchor, and the re-check schedules a retry", async () => {
    const retried: string[] = [];
    const src = createPersonSource({
      getAttestation: async () => row(),
      reverify: async () => true,
      onVerifiedUnanchored: (a) => {
        retried.push(a.badge);
        throw new Error("retry blew up"); // must not break the door
      },
      now: () => Date.parse("2026-11-27T00:00:00Z"),
    });
    const r = await src.lookup(OWNER, BADGE);
    expect(r.status).toBe("pass");
    if (r.status === "pass") expect(r.proof.anchorTx).toBeNull();
    expect(retried).toEqual([BADGE]);
  });

  it("an anchored row doesn't retry", async () => {
    const retried: string[] = [];
    const src = createPersonSource({ getAttestation: async () => row({ anchorTx: "a".repeat(64) }), reverify: async () => true, onVerifiedUnanchored: (a) => retried.push(a.badge) });
    expect((await src.lookup(OWNER, BADGE)).status).toBe("pass");
    expect(retried).toEqual([]);
  });
});
