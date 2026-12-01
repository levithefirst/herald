import { beforeEach, describe, expect, it } from "vitest";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache } from "@/lib/badge";
import { MemoryReceiptStore, newReceipt, cursorOf, type Receipt } from "@/lib/receipts";
import { hitWindow, resetMemoryCounters } from "@/lib/counters";
import { fakeDeps, REVOKED } from "./helpers";

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
  resetMemoryCounters();
});

function deps(store: MemoryReceiptStore, counted: string[]): DoorDeps {
  return {
    badge: fakeDeps(),
    resourceServer: async () => null,
    resources: { headline: { description: "h", produce: async () => ({}) } },
    payTo: "P",
    priceMicroCcd: "7000000",
    record: async (r) => {
      await store.add(r);
      return true;
    },
    countBadgeless: async (scope) => void counted.push(scope),
  };
}

describe("receipt-log flooding", () => {
  it("50 badge-less requests write 0 receipt rows and bump the counter 50 times", async () => {
    const store = new MemoryReceiptStore();
    const counted: string[] = [];
    for (let i = 0; i < 50; i++) {
      const r = await knock({ resource: "headline", url: "u", source: "api", headers: {} }, deps(store, counted));
      expect(r.status).toBe(403);
      expect(r.body.receiptId).toBeNull();
    }
    expect((await store.list(100)).length).toBe(0);
    expect(counted).toHaveLength(50);
    expect(new Set(counted)).toEqual(new Set(["headline"]));
  });
  it("a badged refusal is still a receipt", async () => {
    const store = new MemoryReceiptStore();
    const r = await knock({ resource: "headline", url: "u", source: "api", headers: { "x-agent-badge": REVOKED } }, deps(store, []));
    expect(r.status).toBe(403);
    expect((await store.list(10)).length).toBe(1);
  });
  it("the demo runner's badge-less visitor keeps one receipt for its REPLAY", async () => {
    const store = new MemoryReceiptStore();
    await knock({ resource: "headline", url: "u", source: "demo:stranger", headers: {} }, deps(store, []));
    expect(await store.lastBySource("demo:stranger")).not.toBeNull();
  });
  it("replay for each visitor still resolves after a simulated flood of 1000 other rows", async () => {
    const store = new MemoryReceiptStore();
    const mk = (source: string, verdict: Receipt["verdict"] = "refused") => newReceipt({ badge: "B", verdict, reasons: [], checks: [], txHash: null, explorerUrl: null, idpName: null, resource: "crawl:x", source });
    for (const v of ["stranger", "revoked", "borrowed", "badged"]) await store.add(mk(`demo:${v}`, v === "badged" ? "admitted" : "refused"));
    for (let i = 0; i < 1000; i++) await store.add(mk("api"));
    for (const v of ["stranger", "revoked", "borrowed", "badged"]) expect((await store.lastBySource(`demo:${v}`))?.source).toBe(`demo:${v}`);
    expect((await store.list(1000)).length).toBe(500); // the in-memory log itself is capped
  });
  it("cursor pages walk the log without repeats", async () => {
    const store = new MemoryReceiptStore();
    for (let i = 0; i < 7; i++) await store.add(newReceipt({ badge: `B${i}`, verdict: "refused", reasons: [], checks: [], txHash: null, explorerUrl: null, idpName: null, resource: "r", source: "api" }));
    const p1 = await store.page(3);
    const p2 = await store.page(3, p1.next);
    const p3 = await store.page(3, p2.next);
    expect([...p1.rows, ...p2.rows, ...p3.rows].map((r) => r.badge)).toEqual(["B6", "B5", "B4", "B3", "B2", "B1", "B0"]);
    expect(p3.next).toBeNull();
    expect(cursorOf(p1.rows[0]!)).toContain("|");
  });
});

describe("rate-limit window (survives cold starts via Neon; memory fallback here)", () => {
  it("counts hits per key in a fixed window", async () => {
    expect(await hitWindow("k", 60_000, 120_000)).toBe(1);
    expect(await hitWindow("k", 60_000, 150_000)).toBe(2);
    expect(await hitWindow("k", 60_000, 180_000)).toBe(1); // next window
    expect(await hitWindow("other", 60_000, 180_000)).toBe(1);
  });
});

describe("apiLimit", () => {
  it("answers 429 JSON with Retry-After past the per-IP limit", async () => {
    const { apiLimit, limited } = await import("@/lib/ratelimit");
    const req = () => new Request("https://h/api/door/headline", { headers: { "x-forwarded-for": "203.0.113.7" } });
    let last: Awaited<ReturnType<typeof apiLimit>> = { ok: true };
    for (let i = 0; i < 61; i++) last = await apiLimit(req(), "door");
    expect(last.ok).toBe(false);
    const res = limited(last as { reason: string; retryAfter: number });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await res.json()).toMatchObject({ error: "rate_limited" });
    expect((await apiLimit(new Request("https://h/x", { headers: { "x-forwarded-for": "203.0.113.8" } }), "door")).ok).toBe(true);
  });
});
