import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { displayReasons, isNonceOverlap, NONCE_OVERLAP, PAYMENT_INVALID } from "@/lib/reasons";
import { REASONS } from "@/lib/badge";
import { resetMemoryCounters } from "@/lib/counters";

describe("an overlapping-nonce refusal says what happened (r2f(6))", () => {
  it("recognises the facilitator's code", () => {
    expect(isNonceOverlap("preflight_nonce_mismatch")).toBe(true);
    expect(isNonceOverlap("payer_not_agent_wallet")).toBe(false);
    expect(isNonceOverlap(undefined)).toBe(false);
  });

  it("an old row that said 'The payment didn't check out.' reads plainly on /receipts", () => {
    const row = { reasons: [PAYMENT_INVALID], checks: [{ id: "settle", detail: `${REASONS.settleFailed} (preflight_nonce_mismatch)` }] };
    expect(displayReasons(row)).toEqual(["Two runs from the same wallet overlapped; this payment was not sent."]);
    expect(REASONS.nonceOverlap).toBe(NONCE_OVERLAP);
  });

  it("other refusals show their own cause (r3(12) replaced the generic line)", () => {
    const row = { reasons: [PAYMENT_INVALID], checks: [{ id: "payer", detail: `${PAYMENT_INVALID} (bad_signature)` }] };
    expect(displayReasons(row)).toEqual(["The payment's signature didn't verify against the payer's keys on chain, so nothing was sent."]);
    expect(displayReasons({ reasons: ["This agent was revoked by its owner."], checks: [] })).toEqual(["This agent was revoked by its owner."]);
  });
});

describe("/api/stats gives the badge-less count and when the last one was (r2f(6))", () => {
  beforeAll(() => {
    process.env.CONCORDIUM_NETWORK = "testnet";
    delete process.env.DATABASE_URL;
  });
  beforeEach(() => resetMemoryCounters());

  it("lastWithoutBadgeAt is set after a badge-less refusal", async () => {
    const { GET: knock } = await import("@/app/api/door/[resource]/route");
    const { GET: stats } = await import("@/app/api/stats/route");
    const before = Date.now();
    await knock(new Request("https://h/api/door/headline", { headers: { "x-forwarded-for": "198.51.100.40" } }), { params: Promise.resolve({ resource: "headline" }) });
    const s = (await (await (stats as () => Promise<Response>)()).json()) as { refusedWithoutBadge: number; lastWithoutBadgeAt: string | null };
    expect(s.refusedWithoutBadge).toBe(1);
    expect(Date.parse(s.lastWithoutBadgeAt!)).toBeGreaterThanOrEqual(before - 1000);
  });
});
