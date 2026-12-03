import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { heraldDoor, type DoorEngine, type Resource } from "@herald/door";
import { EURO_PER_ENERGY, FEE, FEE_CCD_EXACT, FEE_CCD_SHORT, FEE_EUR, FEE_PHRASE, FIRST_FEE, eurForAdmissions, eurOf } from "@/lib/fee";
import { MEASURED_FEE_TX, MEASURED_SPONSOR_FEE_MICROCCD } from "@/lib/pricing";
import { PINNED_PAID_RUN } from "@/lib/pinnedpaid";
import { PaidFlow } from "@/components/PaidFlow";

const read = (f: string) => readFileSync(f, "utf8");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|md)$/.test(f) ? [p] : [];
  });
}
const COPY = [...files("app"), ...files("components"), ...files("content"), "README.md", "docs/GO-LIVE.md", "docs/SUBMISSION.md", "docs/ENCODE-COPY.md", "docs/DEMO-SCRIPT.md", "docs/REGISTER.md", "lib/golive.generated.ts", "lib/articles.generated.ts"];

describe("the network fee has one source of truth, and it is real data", () => {
  it("the featured fee is the one stored in the real paid receipt", () => {
    const settle = PINNED_PAID_RUN.checks.find((c) => c.id === "settle");
    expect(PINNED_PAID_RUN.txHash).toBe(FEE.tx);
    expect(Number((settle?.evidence as Record<string, unknown>).sponsorFeeMicroCcd)).toBe(FEE.microCcd);
  });
  it("the euro value comes from the energy and the chain's EUR per energy, not from a typed number", () => {
    expect(EURO_PER_ENERGY).toEqual({ numerator: 1, denominator: 50_000 });
    expect(eurOf(635)).toBe(0.0127);
    expect(FEE_EUR).toBe("0.0127");
    expect(eurForAdmissions(5000)).toBe("63.50");
    // Both measured payments used the same energy, so they are the same number of euros.
    expect(FIRST_FEE.energy).toBe(FEE.energy);
  });
  it("the formats agree and the price guard reads the same constants", () => {
    expect(FEE_CCD_EXACT).toBe("5.079346");
    expect(FEE_CCD_SHORT).toBe("5.08");
    expect(FEE_PHRASE).toBe("5.079346 CCD (€0.0127, 635 energy)");
    expect(MEASURED_SPONSOR_FEE_MICROCCD).toBe(String(FEE.microCcd));
    expect(MEASURED_FEE_TX).toBe(FEE.tx);
  });
  it("the money flow on the homepage shows it, with its euro value", () => {
    const html = renderToStaticMarkup(createElement(PaidFlow, { href: null }));
    expect(html).toContain("5.08 CCD");
    expect(html).toContain("€0.0127");
  });
  it("the README and the plan state the same fee and euro value", () => {
    for (const f of ["README.md", "docs/GO-LIVE.md"]) {
      const t = read(f);
      expect(t, f).toContain("5.079346");
      expect(t, f).toContain("€0.0127");
      expect(t, f).toContain("5.197665"); // the first payment, always next to its own transaction
    }
    expect(read("docs/GO-LIVE.md")).toContain(`€${eurForAdmissions(5000)}`);
    expect(read("app/page.tsx")).toContain("${FEE_PHRASE}");
  });
  it("no page, doc or article states a fee figure that isn't one of the measured ones", () => {
    const allowed = new Set([FEE_CCD_EXACT, FIRST_FEE.microCcd / 1e6 + "", FEE_CCD_SHORT, "5.2"]);
    const bad: string[] = [];
    for (const f of COPY) {
      read(f).split("\n").forEach((l, i) => {
        for (const m of l.matchAll(/\b(5\.\d{1,6})\s*CCD/g)) if (!allowed.has(m[1]!)) bad.push(`${f}:${i + 1} ${m[1]}`);
        if (/€\s?0\.013\b|about €0\.013|about 5\.1\b|about €65/.test(l)) bad.push(`${f}:${i + 1} stale fee wording`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe("the pass is a ticket, said truthfully", () => {
  it("nowhere says a pass only works from the registered wallet", () => {
    const bad = COPY.filter((f) => /only works from|from the registered wallet|from that registered wallet|from the badge's registered wallet/.test(read(f)));
    expect(bad).toEqual([]);
  });
  it("says it was bought by that wallet and is usable by whoever holds it", () => {
    for (const f of ["README.md", "docs/GO-LIVE.md"]) expect(read(f), f).toMatch(/bought by (the|that) (badge's )?registered wallet/);
    for (const f of ["app/page.tsx", "app/door/page.tsx"]) expect(read(f), f).toContain("usable by whoever holds it");
  });
});

describe("the free-tier rate limit counts the IP address, not a badge and not an owner", () => {
  const r: Resource = { name: "crawl:x", description: "X", produce: async () => ({ text: "full" }), teaser: async () => ({ teaser: "t" }) };
  const engine: DoorEngine = {
    async knock() {
      return { status: 402, headers: {}, body: { verdict: "payment_required", badge: "B" } };
    },
    async check() {
      return { badge: "B", passed: true, reasons: [], failedStep: null };
    },
  };
  const req = (headers: Record<string, string>, ip: string) => ({ url: "https://h/x", headers, ip });

  it("the counter key is <section>|<ip>, the same for every visitor behind one IP", async () => {
    const keys: string[] = [];
    const door = heraldDoor({ engine, priceMicroCcd: 1, payTo: "P", freeTier: { perHour: 9, counter: { hit: async (k) => (keys.push(k), keys.length) } } });
    await door.handle(req({}, "203.0.113.7"), r);
    await door.handle(req({ "x-owner": "alice", "x-customer": "bob" }, "203.0.113.7"), r); // other headers change nothing
    await door.handle(req({}, "198.51.100.9"), r);
    await door.handle(req({}, "203.0.113.7"), { ...r, name: "other:y" });
    expect(keys).toEqual(["crawl|203.0.113.7", "crawl|203.0.113.7", "crawl|198.51.100.9", "other|203.0.113.7"]);
  });
  it("a request that carries a badge never touches it", async () => {
    let hits = 0;
    const door = heraldDoor({ engine, priceMicroCcd: 1, payTo: "P", freeTier: { perHour: 1, counter: { hit: async () => ++hits } } });
    for (let i = 0; i < 5; i++) await door.handle(req({ "x-agent-badge": "B" }, "203.0.113.7"), r);
    expect(hits).toBe(0);
  });
  it("the copy says so", () => {
    expect(read("README.md")).toContain("It is not per badge and not per owner");
    expect(read("README.md")).toContain("per IP address");
    expect(read("app/crawl/page.tsx")).toContain("per IP address");
    expect(read("content/articles/fast-lane.md")).toContain("per IP address");
    for (const f of ["README.md", "app/crawl/page.tsx", "app/publish/PublishForm.tsx", "content/articles/fast-lane.md"]) expect(read(f), f).not.toMatch(/per address\b/);
  });
});
