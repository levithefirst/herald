import { describe, expect, it } from "vitest";
import { heraldDoor, MemoryFreeTierCounter, type Decision, type DoorEngine, type Resource } from "@herald/door";
import { report, type CounterRow } from "@/lib/counters";

const res: Resource = { name: "crawl:x", description: "X", produce: async () => ({ text: "full article" }), teaser: async () => ({ teaser: "first paragraph" }) };

function engine(opts: { knockStatus?: number; checkPassed?: boolean; failedId?: string } = {}) {
  const calls = { knock: 0, check: 0 };
  const e: DoorEngine = {
    async knock() {
      calls.knock++;
      const status = opts.knockStatus ?? 403;
      return {
        status,
        headers: {},
        body: status === 200 ? { verdict: "admitted", badge: "B", data: { text: "full article" } } : { verdict: "refused", badge: "B", reasons: ["r"], checks: [{ id: opts.failedId ?? "active", step: 3, status: "fail" }] },
      };
    },
    async check() {
      calls.check++;
      return { badge: "B", passed: opts.checkPassed ?? true, reasons: opts.checkPassed === false ? ["revoked"] : [], failedStep: opts.checkPassed === false ? 3 : null };
    },
  };
  return { e, calls };
}

const req = (headers: Record<string, string> = {}, ip = "1.1.1.1") => ({ url: "https://h/x", headers, ip });

describe("free tier (fast lane, not a wall)", () => {
  it("gives N teasers per IP per hour, then a 429 that explains the fast lane", async () => {
    const { e, calls } = engine();
    const d = heraldDoor({ engine: e, priceMicroCcd: 7_000_000, payTo: "P", freeTier: { perHour: 3, counter: new MemoryFreeTierCounter() } });
    for (let i = 0; i < 3; i++) {
      const r = await d.handle(req(), res);
      expect(r.status).toBe(200);
      expect(r.lane).toBe("free");
      expect(r.headers["x-herald-lane"]).toBe("free");
      expect(r.body).toEqual({ teaser: "first paragraph" });
      expect(r.headers["x-herald-free-remaining"]).toBe(String(2 - i));
    }
    const r = await d.handle(req(), res);
    expect(r.status).toBe(429);
    expect(Number(r.headers["retry-after"])).toBeGreaterThan(0);
    expect(r.body).toMatchObject({ error: "free_tier_used", fastLane: { price: { amountMicroCcd: "7000000", asset: "CCD" }, register: "/agents" } });
    expect(calls.knock).toBe(0);
  });
  it("counts per IP", async () => {
    const { e } = engine();
    const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", freeTier: { perHour: 1 } });
    expect((await d.handle(req({}, "a"), res)).status).toBe(200);
    expect((await d.handle(req({}, "a"), res)).status).toBe(429);
    expect((await d.handle(req({}, "b"), res)).status).toBe(200);
  });
  it("a bad badge is refused with the failing step, never given the free tier", async () => {
    const { e, calls } = engine({ knockStatus: 403 });
    const decisions: Decision[] = [];
    const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", freeTier: { perHour: 3 }, onDecision: (x) => void decisions.push(x) });
    const r = await d.handle(req({ "x-agent-badge": "B" }), res);
    expect(r.status).toBe(403);
    expect(r.lane).toBe("refused");
    expect(calls.knock).toBe(1);
    expect(decisions[0]).toMatchObject({ badgeValid: false, lane: "refused" });
  });
  it("a valid badge refused only at payment still counts as a valid badge", async () => {
    const { e } = engine({ knockStatus: 403, failedId: "payer" });
    const decisions: Decision[] = [];
    const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", onDecision: (x) => void decisions.push(x) });
    await d.handle(req({ "x-agent-badge": "B" }), res);
    expect(decisions[0]!.badgeValid).toBe(true);
  });
  it("a badged agent that pays gets the full article in the fast lane", async () => {
    const { e } = engine({ knockStatus: 200 });
    const r = await heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", freeTier: { perHour: 3 } }).handle(req({ "x-agent-badge": "B" }), res);
    expect(r.lane).toBe("fast");
  });
});

describe("log-only mode", () => {
  it("never blocks: no badge, bad badge and good badge all get the content, and every decision is recorded", async () => {
    for (const passed of [true, false]) {
      const { e, calls } = engine({ checkPassed: passed });
      const decisions: Decision[] = [];
      const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", mode: "log-only", freeTier: { perHour: 0 }, onDecision: (x) => void decisions.push(x) });
      const anon = await d.handle(req(), res);
      const badged = await d.handle(req({ "x-agent-badge": "B" }), res);
      for (const r of [anon, badged]) {
        expect(r.status).toBe(200);
        expect(r.body).toEqual({ text: "full article" });
        expect(r.headers["x-herald-mode"]).toBe("log-only");
      }
      expect(badged.headers["x-herald-would"]).toBe(passed ? "fast" : "refuse");
      expect(calls.knock).toBe(0);
      expect(calls.check).toBe(1);
      expect(decisions.map((x) => x.badgeValid)).toEqual([null, passed]);
    }
  });
  it("an engine error in log-only still serves the content", async () => {
    const e: DoorEngine = { knock: async () => ({ status: 500, headers: {}, body: {} }), check: async () => Promise.reject(new Error("registry down")) };
    const r = await heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", mode: "log-only" }).handle(req({ "x-agent-badge": "B" }), res);
    expect(r.status).toBe(200);
  });
});

describe("report math", () => {
  const rows: CounterRow[] = [
    { day: "2026-11-26", scope: "crawl", lane: "log", verdict: "no_badge", n: 70 },
    { day: "2026-11-26", scope: "crawl", lane: "log", verdict: "valid_badge", n: 20 },
    { day: "2026-11-27", scope: "crawl", lane: "log", verdict: "invalid_badge", n: 5 },
    { day: "2026-11-27", scope: "crawl", lane: "fast", verdict: "valid_badge", n: 5 },
  ];
  it("share of all traffic and of badged traffic with a valid badge", () => {
    const r = report(rows);
    expect(r.total).toBe(100);
    expect(r.validBadge).toBe(25);
    expect(r.withBadge).toBe(30);
    expect(r.pctValidOfAll).toBe(25);
    expect(r.pctValidOfBadged).toBe(83.3);
    expect(r.byLane).toEqual({ log: 95, fast: 5 });
  });
  it("empty week is 0%, not NaN", () => {
    expect(report([]).pctValidOfAll).toBe(0);
  });
});
