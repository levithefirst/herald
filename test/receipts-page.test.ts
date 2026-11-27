import { describe, expect, it } from "vitest";
import { MemoryReceiptStore, newReceipt, type Receipt } from "@/lib/receipts";
import type { Check } from "@/lib/badge";

async function store(n: number) {
  const s = new MemoryReceiptStore();
  for (let i = 0; i < n; i++) {
    const checks: Check[] = [
      { step: 1, id: "badge", label: "Badge present", status: "pass", detail: "x".repeat(300) },
      { step: 9, id: "settle", label: "Settled", status: i % 2 ? "fail" : "pass", detail: "The payment couldn't be settled on chain. (preflight_nonce_mismatch)" },
    ];
    const r: Receipt = { ...newReceipt({ badge: "b", verdict: i % 2 ? "refused" : "admitted", reasons: [i % 2 ? "The payment couldn't be settled on chain." : "ok"], checks, txHash: null, explorerUrl: null, idpName: null, resource: "crawl:x", source: "api" }), at: new Date(Date.UTC(2026, 10, 27, 0, 0, i)).toISOString() };
    await s.add(r, null);
  }
  return s;
}

describe("/receipts list (r3(10))", () => {
  it("pages 25 at a time, older and newer, newest first", async () => {
    const s = await store(60);
    const p1 = await s.pageSummary(25, null);
    expect(p1.rows).toHaveLength(25);
    expect(p1.newer).toBeNull();
    const p2 = await s.pageSummary(25, p1.older);
    expect(p2.rows).toHaveLength(25);
    expect(p2.rows[0]!.at < p1.rows.at(-1)!.at).toBe(true);
    const p3 = await s.pageSummary(25, p2.older);
    expect(p3.rows).toHaveLength(10);
    expect(p3.older).toBeNull();
    const back = await s.pageSummary(25, p3.newer, "newer");
    expect(back.rows.map((r) => r.id)).toEqual(p2.rows.map((r) => r.id));
    const first = await s.pageSummary(25, p2.newer, "newer");
    expect(first.rows.map((r) => r.id)).toEqual(p1.rows.map((r) => r.id));
    expect(first.newer).toBeNull();
  });

  it("carries only the failing checks, enough for the refusal line, not the full JSON", async () => {
    const s = await store(4);
    const { rows } = await s.pageSummary(25, null);
    for (const r of rows) expect(r.checks.every((c) => c.status === "fail")).toBe(true);
    expect(JSON.stringify(rows).length).toBeLessThan(JSON.stringify(await s.list(4)).length / 2);
    expect((await s.get(rows[0]!.id))!.checks).toHaveLength(2); // the details page still has everything
  });
});
