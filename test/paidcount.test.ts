import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { paidAdmissions } from "@/lib/paidcount";
import { PINNED_PAID_RUN } from "@/lib/pinnedpaid";
import { MemoryReceiptStore, newReceipt, type ReceiptStore } from "@/lib/receipts";
import { PaidCount } from "@/components/PaidCount";

const base = { badge: "JyP9YVUwEXJHHMVD1FZNJ", reasons: [], resource: "crawl:x", idpName: null, explorerUrl: null, source: "demo:badged", checks: [] };
const tx = (n: number) => n.toString(16).padStart(64, "0");

describe("the hero's paid-admission count comes from the receipts store", () => {
  it("counts distinct settlement transactions of admitted receipts, nothing else", async () => {
    const s = new MemoryReceiptStore();
    for (const n of [1, 2, 3]) await s.add(newReceipt({ ...base, verdict: "admitted", txHash: tx(n) }));
    await s.add(newReceipt({ ...base, verdict: "admitted", txHash: tx(3) })); // same payment twice: one admission
    await s.add(newReceipt({ ...base, verdict: "admitted", txHash: null })); // a pass reuse has no payment
    await s.add(newReceipt({ ...base, verdict: "refused", txHash: null }));
    expect(await paidAdmissions(s)).toBe(3);
  });

  it("moves when the store moves (it is read, not typed in)", async () => {
    const s = new MemoryReceiptStore();
    for (const n of [1, 2]) await s.add(newReceipt({ ...base, verdict: "admitted", txHash: tx(n) }));
    const before = await paidAdmissions(s);
    await s.add(newReceipt({ ...base, verdict: "admitted", txHash: tx(9) }));
    expect(await paidAdmissions(s)).toBe(before + 1);
  });

  it("an empty store falls back to the pinned replay, which is one real paid admission", async () => {
    expect(PINNED_PAID_RUN.txHash).toMatch(/^[0-9a-f]{64}$/);
    expect(await paidAdmissions(new MemoryReceiptStore())).toBe(1);
  });

  it("a store that can't answer throws, so the page shows no number instead of a wrong one", async () => {
    const broken = { paidCount: async () => Promise.reject(new Error("db down")) } as unknown as ReceiptStore;
    await expect(paidAdmissions(broken)).rejects.toThrow("db down");
  });

  it("the hero line says it plainly, in the singular and the plural, and renders nothing when unknown", () => {
    expect(renderToStaticMarkup(createElement(PaidCount, { n: 12 }))).toContain("12");
    expect(renderToStaticMarkup(createElement(PaidCount, { n: 12 }))).toContain("paid admissions at the door so far, on testnet");
    expect(renderToStaticMarkup(createElement(PaidCount, { n: 1 }))).toContain("paid admission at the door so far");
    expect(renderToStaticMarkup(createElement(PaidCount, { n: 1 }))).not.toContain("admissions");
    expect(renderToStaticMarkup(createElement(PaidCount, { n: undefined }))).toBe("");
  });

  it("the homepage passes the live value to it, and no number is typed into the hero", () => {
    const page = readFileSync("app/page.tsx", "utf8");
    expect(page).toContain("const { last, stats, paid } = await frontDoorData();");
    expect(page.match(/<PaidCount n=\{paid\}/g)).toHaveLength(2);
    expect(readFileSync("lib/firstpaint.ts", "utf8")).toContain("paidAdmissions()");
  });
});
