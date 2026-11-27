import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DoorEngine, EngineKnock } from "@herald/door";
import { MemoryFreeTierCounter } from "@herald/door";
import { DISPATCH_ID, originUrl, parsePublishers, publisherDoor, publisherResource, type Publisher } from "@/lib/publishers";

const PAY_A = "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6";
const PAY_B = "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB";

let server: Server;
let origin = "";
const hits: string[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    hits.push(req.url ?? "");
    if (req.url?.startsWith("/site/missing")) {
      res.writeHead(404).end("nope");
      return;
    }
    res.writeHead(200, { "content-type": "text/plain" }).end(`Page ${req.url}. ${"Lorem ipsum ".repeat(60)}`);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const a = server.address() as { port: number };
  origin = `http://127.0.0.1:${a.port}/site`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

/** Stand-in engine: "good" badge with a payment is admitted (and only then calls produce), "good" alone gets a 402, "bad" is refused. */
function engine(seen: EngineKnock[]): DoorEngine {
  return {
    async knock(k) {
      seen.push(k);
      const b = k.headers["x-agent-badge"];
      if (b === "good" && k.headers["payment-signature"]) return { status: 200, headers: {}, body: { badge: b, data: await k.produce() } };
      if (b === "good") return { status: 402, headers: {}, body: { badge: b, payTo: k.payTo } };
      return { status: 403, headers: {}, body: { badge: b ?? null, reasons: ["refused"], checks: [{ id: "registry", status: "fail" }] } };
    },
    async check(h) {
      return { badge: h["x-agent-badge"] ?? null, passed: h["x-agent-badge"] === "good", reasons: [], failedStep: null };
    },
  };
}

function pub(over: Partial<Publisher> = {}): Publisher {
  return { id: "acme", name: "Acme Notes", origin, payTo: PAY_A, price: "7000000", mode: "enforce", freeTier: 0, asset: "CCD", ...over };
}

async function knock(p: Publisher, path: string[], headers: Record<string, string>, seen: EngineKnock[] = []) {
  const door = publisherDoor(p, engine(seen), { counter: new MemoryFreeTierCounter(), onDecision: () => {} });
  const handler = door.next(async () => publisherResource(p, path));
  const r = await handler(new Request(`https://useherald.vercel.app/api/p/${p.id}/${path.join("/")}`, { headers }), {});
  return { status: r.status, body: (await r.json()) as Record<string, unknown>, headers: r.headers };
}

describe("publisher reverse-proxy door", () => {
  it("forwards an admitted request to the origin and returns its body", async () => {
    hits.length = 0;
    const r = await knock(pub(), ["posts", "hello"], { "x-agent-badge": "good", "payment-signature": "x" });
    expect(r.status).toBe(200);
    expect(hits).toEqual(["/site/posts/hello"]);
    const data = r.body.data as { publisher: string; text: string };
    expect(data.publisher).toBe("Acme Notes");
    expect(data.text).toMatch(/^Page \/site\/posts\/hello\./);
  });

  it("a refused request never hits the origin", async () => {
    hits.length = 0;
    expect((await knock(pub(), ["posts", "hello"], { "x-agent-badge": "bad" })).status).toBe(403);
    expect((await knock(pub(), ["posts", "hello"], { "x-agent-badge": "good" })).status).toBe(402);
    expect((await knock(pub(), ["posts", "hello"], {})).status).toBe(403); // no free tier on this entry
    expect(hits).toEqual([]);
  });

  it("asks for payment to each publisher's own payTo, at its own price, and labels receipts with its id", async () => {
    const seen: EngineKnock[] = [];
    await knock(pub(), ["a"], { "x-agent-badge": "good" }, seen);
    await knock(pub({ id: "beta", payTo: PAY_B, price: "2500000" }), ["a"], { "x-agent-badge": "good" }, seen);
    expect(seen.map((k) => [k.payTo, k.priceMicroCcd, k.source, k.resource])).toEqual([
      [PAY_A, "7000000", "publisher:acme", "p.acme:a"],
      [PAY_B, "2500000", "publisher:beta", "p.beta:a"],
    ]);
  });

  it("log-only never blocks: a bad badge and no badge both get the page", async () => {
    hits.length = 0;
    const p = pub({ mode: "log-only" });
    const bad = await knock(p, ["x"], { "x-agent-badge": "bad" });
    const none = await knock(p, ["x"], {});
    expect([bad.status, none.status]).toEqual([200, 200]);
    expect(bad.headers.get("x-herald-would")).toBe("refuse");
    expect(none.headers.get("x-herald-would")).toBe("free");
    expect(hits).toHaveLength(2);
  });

  it("free tier: a teaser cut from the origin, then a 429 that never reaches it", async () => {
    hits.length = 0;
    const p = pub({ freeTier: 1 });
    const door = publisherDoor(p, engine([]), { counter: new MemoryFreeTierCounter(), onDecision: () => {} });
    const h = door.next(async () => publisherResource(p, ["t"]));
    const req = () => new Request("https://useherald.vercel.app/api/p/acme/t", { headers: { "x-forwarded-for": "9.9.9.9" } });
    const first = await h(req(), {});
    expect(first.status).toBe(200);
    expect(((await first.json()) as { teaser: string }).teaser.length).toBeLessThanOrEqual(400);
    expect((await h(req(), {})).status).toBe(429);
    expect(hits).toHaveLength(1);
  });

  it("a dead or missing origin page after payment is an error body, not a crash", async () => {
    const r = await knock(pub(), ["missing"], { "x-agent-badge": "good", "payment-signature": "x" });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ error: "origin_error", originStatus: 404 });
    const dead = await knock(pub({ origin: "http://127.0.0.1:1/site" }), ["a"], { "x-agent-badge": "good", "payment-signature": "x" });
    expect(dead.body.data).toMatchObject({ error: "origin_unavailable" });
  });

  it("paths can't leave the origin", () => {
    expect(originUrl("https://ex.com/blog", ["..", "admin"])).toBeNull();
    expect(originUrl("https://ex.com/blog", ["a%2F..%2Fb"])).toBeNull();
    expect(originUrl("https://ex.com/blog", ["a", "b"])?.toString()).toBe("https://ex.com/blog/a/b");
  });
});

describe("HERALD_PUBLISHERS", () => {
  it("the Dispatch is always an entry, served in-process", () => {
    const l = parsePublishers(undefined);
    expect(l.map((p) => [p.id, p.origin, p.asset])).toEqual([
      [DISPATCH_ID, "internal:dispatch", "CCD"],
      ["dispatch-eurr", "internal:dispatch", "EURR"],
    ]);
    expect(publisherResource(l[0]!, ["payer-binding"])?.name).toBe("crawl:payer-binding");
    expect(publisherResource(l[0]!, ["no-such-post"])).toBeNull();
  });

  it("one env entry adds a publisher; bad entries are skipped with a warning", () => {
    const warns: string[] = [];
    const l = parsePublishers(
      JSON.stringify([
        { id: "acme", name: "Acme Notes", origin: "https://acme.example/blog", payTo: PAY_A, price: 5000000, mode: "log-only", freeTier: 3 },
        { id: "evil", name: "x", origin: "file:///etc", payTo: PAY_A, price: 1 },
        { id: "acme", name: "dup", origin: "https://dup.example", payTo: PAY_A, price: 1 },
        { id: "nopay", name: "x", origin: "https://x.example", payTo: "nope", price: 1 },
      ]),
      (m) => warns.push(m),
    );
    expect(l.map((p) => p.id)).toEqual(["dispatch", "dispatch-eurr", "acme"]);
    expect(l[2]).toMatchObject({ price: "5000000", mode: "log-only", freeTier: 3, asset: "CCD" });
    expect(warns).toHaveLength(3);
    expect(parsePublishers("not json", () => {}).map((p) => p.id)).toEqual(["dispatch", "dispatch-eurr"]);
  });
});

describe("remoteCheckEngine (outside server, log-only)", () => {
  it("never blocks, and records what Herald's /api/check said", async () => {
    const { heraldDoor, remoteCheckEngine } = await import("@herald/door");
    const answers: Record<string, unknown> = { good: { verdict: "pass", badge: "good" }, bad: { verdict: "refused", reasons: ["revoked"], checks: [{ step: 3, status: "fail" }] }, flaky: { verdict: "warn" } };
    const asked: string[] = [];
    const fakeFetch = (async (url: string) => {
      asked.push(url);
      return Response.json(answers[new URL(url).searchParams.get("badge")!]);
    }) as unknown as typeof fetch;
    const decisions: (boolean | null)[] = [];
    const door = heraldDoor({ engine: remoteCheckEngine({ base: "https://useherald.vercel.app", fetch: fakeFetch }), priceMicroCcd: 7_000_000, payTo: PAY_A, mode: "log-only", onDecision: (d) => void decisions.push(d.badgeValid) });
    const res = { name: "posts:x", description: "x", produce: async () => ({ ok: true }) };
    const out = [];
    for (const b of ["good", "bad", "flaky", null]) {
      const r = await door.handle({ url: "https://blog.example/posts/x", headers: b ? { "x-agent-badge": b } : {}, ip: "1.1.1.1" }, res);
      out.push([r.status, r.headers["x-herald-would"]]);
    }
    expect(out).toEqual([[200, "fast"], [200, "refuse"], [200, "free"], [200, "free"]]);
    expect(decisions).toEqual([true, false, null, null]);
    expect(asked[0]).toBe("https://useherald.vercel.app/api/check?badge=good");
  });
});
