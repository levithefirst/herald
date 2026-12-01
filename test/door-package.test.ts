import { describe, expect, it } from "vitest";
import { heraldDoor, type DoorEngine, type Decision, type Resource } from "@herald/door";

function engine(status = 200) {
  const calls: { knock: number; check: number; last?: Record<string, unknown> } = { knock: 0, check: 0 };
  const e: DoorEngine = {
    async knock(k) {
      calls.knock++;
      calls.last = k as unknown as Record<string, unknown>;
      const headers: Record<string, string> = status === 402 ? { "PAYMENT-REQUIRED": "x" } : {};
      const body: Record<string, unknown> = status === 200 ? { verdict: "admitted", badge: "B", data: await k.produce() } : { verdict: "refused", badge: "B", reasons: ["nope"] };
      return { status, headers, body };
    },
    async check() {
      calls.check++;
      return { badge: "B", passed: true, reasons: [], failedStep: null };
    },
  };
  return { e, calls };
}

const res: Resource = { name: "crawl:x", description: "X", produce: async () => ({ text: "full" }), teaser: async () => ({ teaser: "first" }) };

describe("@herald/door, enforce mode", () => {
  it("passes price, payTo and the resource to the engine and labels the lane", async () => {
    const { e, calls } = engine(200);
    const decisions: Decision[] = [];
    const d = heraldDoor({ engine: e, priceMicroCcd: 7_000_000, payTo: "PAYTO", onDecision: (x) => void decisions.push(x) });
    const r = await d.handle({ url: "https://h/x", headers: { "x-agent-badge": "B" }, ip: "1.2.3.4" }, res);
    expect(r.status).toBe(200);
    expect(r.headers["x-herald-lane"]).toBe("fast");
    expect(calls.last).toMatchObject({ payTo: "PAYTO", priceMicroCcd: "7000000", resource: "crawl:x" });
    expect(decisions[0]).toMatchObject({ lane: "fast", badge: "B", mode: "enforce" });
  });
  it("next() adapter returns JSON with CORS and 404 for unknown resources", async () => {
    const { e } = engine(402);
    const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P" });
    const h = d.next(async (_req, ctx: { slug: string }) => (ctx.slug === "x" ? res : null));
    const ok = await h(new Request("https://h/x", { headers: { "x-agent-badge": "B" } }), { slug: "x" });
    expect(ok.status).toBe(402);
    expect(ok.headers.get("x-herald-lane")).toBe("payment_required");
    expect(ok.headers.get("payment-required")).toBe("x");
    const missing = await h(new Request("https://h/y"), { slug: "y" });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: "not_found" });
  });
  it("express() adapter writes status, headers and JSON", async () => {
    const { e } = engine(403);
    const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P" });
    const out: { status?: number; headers?: Record<string, string>; body?: unknown } = {};
    const resObj = {
      status(c: number) {
        out.status = c;
        return resObj;
      },
      set(h: Record<string, string>) {
        out.headers = h;
        return resObj;
      },
      json(b: unknown) {
        out.body = b;
        return b;
      },
    };
    await d.express(() => res)({ headers: { "x-agent-badge": "B", host: "h" }, originalUrl: "/a/x", ip: "1.1.1.1" }, resObj);
    expect(out.status).toBe(403);
    expect(out.headers?.["x-herald-lane"]).toBe("refused");
  });
  it("a failing onDecision never changes the answer", async () => {
    const { e } = engine(200);
    const d = heraldDoor({ engine: e, priceMicroCcd: 1, payTo: "P", onDecision: () => { throw new Error("log down"); } });
    expect((await d.handle({ url: "u", headers: { "x-agent-badge": "B" }, ip: "i" }, res)).status).toBe(200);
  });
});
