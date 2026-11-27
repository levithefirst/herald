import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { counterWarning, resetMemoryCounters, setCounterWarn } from "@/lib/counters";

beforeAll(() => {
  process.env.CONCORDIUM_NETWORK = "testnet";
  delete process.env.DATABASE_URL;
  process.env.HERALD_FREE_TIER_PER_HOUR = "0"; // every badge-less knock on the Dispatch is refused straight away
});
beforeEach(() => resetMemoryCounters());
afterEach(() => setCounterWarn((l) => console.warn(l)));

async function stats() {
  const { GET } = await import("@/app/api/stats/route");
  return (await (await (GET as () => Promise<Response>)()).json()) as { refusedWithoutBadge: number; refused: number };
}

const ip = (n: number) => ({ "x-forwarded-for": `198.51.100.${n}` });

describe("badge-less refusals are counted (Tester N-4)", () => {
  it("two badge-less knocks on /api/door/headline raise refusedWithoutBadge by two", async () => {
    const { GET } = await import("@/app/api/door/[resource]/route");
    const before = (await stats()).refusedWithoutBadge;
    for (const n of [1, 2]) {
      const r = await GET(new Request("https://h/api/door/headline", { headers: ip(n) }), { params: Promise.resolve({ resource: "headline" }) });
      expect(r.status).toBe(403);
    }
    expect((await stats()).refusedWithoutBadge).toBe(before + 2);
  });

  it("two badge-less knocks on /api/crawl/<slug> raise it by two (counted once each)", async () => {
    const { GET } = await import("@/app/api/crawl/[slug]/route");
    const before = (await stats()).refusedWithoutBadge;
    for (const n of [3, 4]) {
      const r = await GET(new Request("https://h/api/crawl/payer-binding", { headers: ip(n) }), { params: Promise.resolve({ slug: "payer-binding" }) });
      expect([403, 429]).toContain(r.status);
    }
    expect((await stats()).refusedWithoutBadge).toBe(before + 2);
  });

  it("a publisher door with no free tier counts each badge-less refusal once, not twice", async () => {
    const { GET } = await import("@/app/api/p/[publisher]/[...path]/route");
    const before = (await stats()).refusedWithoutBadge;
    for (const n of [5, 6]) {
      const r = await GET(new Request("https://h/api/p/dispatch-eurr/payer-binding", { headers: ip(n) }), { params: Promise.resolve({ publisher: "dispatch-eurr", path: ["payer-binding"] }) });
      expect(r.status).toBe(403);
    }
    expect((await stats()).refusedWithoutBadge).toBe(before + 2);
  });

  it("a failed counter write logs one line with no connection string", () => {
    const line = counterWarning("bumpCounter headline/refused/no_badge", new Error("connect ECONNREFUSED postgres://u:p4ss@ep-x.eu-central-1.aws.neon.tech/db?sslmode=require"));
    expect(line).toMatch(/^\[counters\] bumpCounter headline\/refused\/no_badge failed/);
    expect(line).not.toMatch(/p4ss|neon\.tech|postgres:\/\//);
    expect(line.split("\n")).toHaveLength(1);
  });

  it("the warning is actually emitted when the database is unreachable", async () => {
    vi.resetModules();
    process.env.DATABASE_URL = "postgres://nobody:none@127.0.0.1:1/none"; // check-secrets:allow (dummy)
    const c = await import("@/lib/counters");
    const lines: string[] = [];
    c.setCounterWarn((l) => lines.push(l));
    await c.bumpCounter("headline", "refused", "no_badge");
    delete process.env.DATABASE_URL;
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines[0]).toMatch(/^\[counters\]/);
    expect(lines.join(" ")).not.toContain("none@");
  }, 20_000);
});
