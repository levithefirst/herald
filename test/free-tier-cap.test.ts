import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clientIp } from "@herald/door";
import { resetMemoryCounters } from "@/lib/counters";

beforeAll(() => {
  process.env.CONCORDIUM_NETWORK = "testnet";
  process.env.HERALD_FREE_TIER_PER_HOUR = "3";
  delete process.env.DATABASE_URL;
});
beforeEach(() => resetMemoryCounters());

describe("the free-tier cap fires (r3(14))", () => {
  it("four badge-less hits from one IP in an hour: the 4th is a 429 that explains the fast lane, even with a spoofed x-forwarded-for", async () => {
    const { GET } = await import("@/app/api/crawl/[slug]/route");
    const out: { status: number; remaining: string | null; body: Record<string, unknown> }[] = [];
    for (let i = 0; i < 4; i++) {
      // Vercel's own header is the same each time; the client-set x-forwarded-for changes every request.
      const req = new Request("https://h/api/crawl/fast-lane", { headers: { "x-vercel-forwarded-for": "203.0.113.209", "x-forwarded-for": `10.0.0.${i}` } });
      const r = await GET(req, { params: Promise.resolve({ slug: "fast-lane" }) });
      out.push({ status: r.status, remaining: r.headers.get("x-herald-free-remaining"), body: (await r.json()) as Record<string, unknown> });
    }
    expect(out.map((o) => o.status)).toEqual([200, 200, 200, 429]);
    expect(out.map((o) => o.remaining)).toEqual(["2", "1", "0", null]);
    expect(out[3]!.body).toMatchObject({ error: "free_tier_used", fastLane: { how: expect.stringMatching(/X-Agent-Badge/) } });
  });

  it("keys on Vercel's header first, then x-real-ip, and only then the first x-forwarded-for hop", () => {
    const h = (o: Record<string, string>) => (n: string) => o[n];
    expect(clientIp(h({ "x-vercel-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("1.1.1.1");
    expect(clientIp(h({ "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("2.2.2.2");
    expect(clientIp(h({ "x-forwarded-for": "3.3.3.3, 4.4.4.4" }))).toBe("3.3.3.3");
    expect(clientIp(h({}))).toBe("unknown");
  });

  it("a fallback to memory logs a line and shows in counterBackend()", async () => {
    vi.resetModules();
    process.env.DATABASE_URL = "postgres://nobody:none@127.0.0.1:1/none"; // check-secrets:allow (dummy)
    const c = await import("@/lib/counters");
    const lines: string[] = [];
    c.setCounterWarn((l) => lines.push(l));
    expect(await c.hitWindow("k", 3600_000)).toBe(1);
    delete process.env.DATABASE_URL;
    expect(lines[0]).toMatch(/^\[counters\] hitWindow/);
    expect(c.counterBackend()).toMatchObject({ backend: "memory", shared: false });
    expect(c.counterBackend().fallbacks).toBeGreaterThanOrEqual(1);
  }, 20_000);
});
