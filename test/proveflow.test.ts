import { describe, expect, it } from "vitest";
import { runProve, type Wallet } from "@/lib/proveflow";
import { checkOwner, connectedAccounts, mismatchMessage } from "@/lib/proveowner";

const OWNER = "4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn";
const OTHER = "3Psi9vUQ6fU1KqV2gG2yqwnW1w2J1cYb7bq9bQ1eXDoXUcUdN5X";
const BADGE = "JyP9YVUwEXJHHMVD1FZNJ";

type Log = string[];

function setup(o: { connect?: () => Promise<unknown>; requestAccounts?: () => Promise<unknown>; selected?: string | undefined; owner?: string | null; popup?: () => Promise<unknown>; attestOk?: boolean; useConnect?: boolean }) {
  const log: Log = [];
  const wallet: Wallet = {
    ...(o.useConnect === false
      ? { requestAccounts: async () => (log.push("requestAccounts"), o.requestAccounts ? o.requestAccounts() : [OWNER]) }
      : { connect: async () => (log.push("connect"), o.connect ? o.connect() : OWNER) }),
    getMostRecentlySelectedAccount: async () => (log.push("selected"), o.selected),
    requestVerifiablePresentation: async () => {
      log.push("popup");
      return o.popup ? o.popup() : { toString: () => JSON.stringify({ type: "VerifiablePresentation" }) };
    },
  };
  const f = (async (url: string, init?: RequestInit) => {
    const u = String(url);
    if (u.startsWith("/api/id/owner/")) return (log.push("owner"), Response.json({ badge: BADGE, owner: o.owner === undefined ? OWNER : o.owner }));
    if (u === "/api/id/challenge") return (log.push("challenge"), Response.json({ nonce: "n", wallet: { challenge: "c", statements: [] } }));
    if (u === "/api/id/attest") return (log.push("attest"), o.attestOk === false ? Response.json({ attested: false, message: "That proof isn't from the owner account." }, { status: 403 }) : Response.json({ attested: true, statement: "dob<=20081202", expiresAt: "2027-01-01T00:00:00.000Z", blockHash: "ab".repeat(32) }));
    if (u.startsWith("/api/check/")) return (log.push("check"), Response.json({ verdict: "pass", reasons: [], checks: [{ step: 2, id: "registry", status: "pass" }, { step: 3, id: "active", status: "pass" }, { step: 7, id: "person", status: "pass" }] }));
    throw new Error(`unexpected fetch ${u} ${init?.method ?? "GET"}`);
  }) as typeof fetch;
  return { wallet, f, log };
}

describe("/prove flow", () => {
  it("different account: says so, never opens the proof request, never asks for a challenge", async () => {
    const t = setup({ connect: async () => OTHER, selected: OTHER });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r).toEqual({ s: "mismatch", owner: OWNER, connected: [OTHER] });
    expect(t.log).not.toContain("popup");
    expect(t.log).not.toContain("challenge");
    expect(t.log).not.toContain("attest");
    expect(t.log.indexOf("connect")).toBeLessThan(t.log.indexOf("owner"));
  });

  it("owner's account: connect, owner lookup, challenge, proof request, attest, then the free check, in that order", async () => {
    const t = setup({ selected: OWNER });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r.s).toBe("done");
    if (r.s === "done") {
      expect(r.d.verdict).toBe("admitted");
      expect(r.d.statement).toBe("dob<=20081202");
    }
    const order = t.log.filter((x) => ["connect", "owner", "challenge", "popup", "attest", "check"].includes(x));
    expect(order).toEqual(["connect", "owner", "challenge", "popup", "attest", "check"]);
  });

  it("falls back to requestAccounts when connect isn't there", async () => {
    const t = setup({ useConnect: false, selected: undefined });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r.s).toBe("done");
    expect(t.log[0]).toBe("requestAccounts");
  });

  it("several connected accounts, one of them the owner: goes on", async () => {
    const t = setup({ useConnect: false, requestAccounts: async () => [OTHER, OWNER], selected: OTHER });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r.s).toBe("done");
  });

  it("owner not known (no active agent): doesn't guess, lets the server answer at the challenge", async () => {
    const t = setup({ owner: null, selected: OTHER, connect: async () => OTHER });
    await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(t.log).toContain("challenge");
  });

  it("connection declined: its own plain message, nothing else is called", async () => {
    const t = setup({ connect: async () => Promise.reject(new Error("User rejected the request")) });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r).toEqual({ s: "error", message: expect.stringContaining("declined") });
    expect(t.log).not.toContain("owner");
    expect(t.log).not.toContain("popup");
  });

  it("no account connected: asks the visitor to choose one, no proof request", async () => {
    const t = setup({ connect: async () => undefined, selected: undefined });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r.s).toBe("error");
    expect(t.log).not.toContain("popup");
  });

  it("proof declined in the wallet: plain message, nothing sent to Herald", async () => {
    const t = setup({ selected: OWNER, popup: async () => Promise.reject(new Error("User declined")) });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r.s).toBe("error");
    expect(t.log).not.toContain("attest");
  });

  it("Herald refusing the proof is shown with Herald's own words (the server check is not loosened here)", async () => {
    const t = setup({ selected: OWNER, attestOk: false });
    const r = await runProve({ wallet: t.wallet, badge: BADGE, fetch: t.f, say: () => {} });
    expect(r).toEqual({ s: "error", message: "That proof isn't from the owner account." });
  });
});

describe("owner helpers", () => {
  it("connectedAccounts merges strings, lists and blanks without duplicates", () => {
    expect(connectedAccounts(undefined, OWNER, [OWNER, OTHER], "", null)).toEqual([OWNER, OTHER]);
  });
  it("checkOwner", () => {
    expect(checkOwner([OWNER], OWNER)).toBe("match");
    expect(checkOwner([OTHER, OWNER], OWNER)).toBe("match");
    expect(checkOwner([OTHER], OWNER)).toBe("mismatch");
    expect(checkOwner([], OWNER)).toBe("unknown");
    expect(checkOwner([OTHER], null)).toBe("unknown");
  });
  it("the mismatch message names both accounts, says only the owner can prove, and says no request was opened", () => {
    const m = mismatchMessage(OWNER, [OTHER]);
    expect(m).toContain("4o35tL");
    expect(m).toContain("3Psi9v");
    expect(m).toMatch(/Only the owner account can prove it/);
    expect(m).toMatch(/didn't open the proof request/);
    expect(m).not.toContain("—");
  });
});
