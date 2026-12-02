import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { last } from "@/lib/demolast";
import { PINNED_PAID_RUN } from "@/lib/pinnedpaid";
import { MemoryReceiptStore, newReceipt, type Receipt } from "@/lib/receipts";
import { LandingStage } from "@/components/LandingStage";
import { stageItems } from "@/lib/stageitems";

const REAL_TX = "f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9";
const BADGE = "JyP9YVUwEXJHHMVD1FZNJ";

const base = { badge: BADGE, verdict: "admitted" as const, reasons: [], resource: "crawl:x", idpName: null, explorerUrl: null, source: "demo:badged" };
const paid = (tx: string, at: string): Receipt => ({ ...newReceipt({ ...base, txHash: tx, checks: [{ step: 10, id: "settle", label: "Settled", status: "pass", evidence: { txHash: tx } }] }), at });
const reuse = (at: string): Receipt => ({ ...newReceipt({ ...base, txHash: null, checks: [{ step: 8, id: "payment", label: "Payment", status: "pass", evidence: { pass: "reused", boughtIn: REAL_TX } }] }), at });

describe("the Badged replay shows a real paid run, not a pass reuse", () => {
  it("prefers the latest paid admission over a newer pass-reuse row from the same run", async () => {
    const store = new MemoryReceiptStore();
    await store.add(paid(REAL_TX, "2026-11-28T07:52:40.437Z"));
    await store.add(reuse("2026-11-28T07:52:40.491Z")); // newer, and the one the old code showed
    const r = (await last("badged", store))!;
    expect(r.txHash).toBe(REAL_TX);
    expect(r.checks.some((c) => c.id === "settle" && c.status === "pass")).toBe(true);
  });

  it("takes the newest paid run when there are several", async () => {
    const store = new MemoryReceiptStore();
    await store.add(paid("aa".repeat(32), "2026-11-27T10:00:00.000Z"));
    await store.add(paid("bb".repeat(32), "2026-11-28T10:00:00.000Z"));
    await store.add(reuse("2026-11-28T10:00:01.000Z"));
    expect((await last("badged", store))!.txHash).toBe("bb".repeat(32));
  });

  it("falls back to the pinned real run when the store has no paid run (a fresh deployment)", async () => {
    const store = new MemoryReceiptStore();
    await store.add(reuse("2026-11-28T07:52:40.491Z"));
    const r = (await last("badged", store))!;
    expect(r.id).toBe(PINNED_PAID_RUN.id);
    expect(r.txHash).toBe(REAL_TX);
  });

  it("other visitors still show their latest run, and an empty store has none for them", async () => {
    const store = new MemoryReceiptStore();
    expect(await last("stranger", store)).toBeNull();
    await store.add({ ...newReceipt({ ...base, source: "demo:revoked", verdict: "refused", txHash: null, checks: [] }), at: "2026-11-28T09:00:00.000Z" });
    expect((await last("revoked", store))!.verdict).toBe("refused");
  });

  it("the pinned run is the real one: all eleven steps, settled, the transaction CCDExplorer shows", () => {
    expect(PINNED_PAID_RUN.txHash).toBe(REAL_TX);
    expect(PINNED_PAID_RUN.verdict).toBe("admitted");
    expect(PINNED_PAID_RUN.checks).toHaveLength(11);
    expect(PINNED_PAID_RUN.checks.find((c) => c.id === "settle")).toMatchObject({ status: "pass", evidence: { txHash: REAL_TX } });
    expect(PINNED_PAID_RUN.checks.some((c) => (c.evidence as Record<string, unknown> | undefined)?.pass === "reused")).toBe(false);
  });

  it("the landing stage shows it with its settlement link, ADMITTED, and the REPLAY label", () => {
    const html = renderToStaticMarkup(createElement(LandingStage, { items: stageItems({ badged: PINNED_PAID_RUN }), badgeless: "" }));
    expect(html).toContain("REPLAY");
    expect(html).toContain("ADMITTED".charAt(0) + "dmitted"); // the verdict word is rendered (styled uppercase)
    expect(html).toContain("x402 pass paid, fee sponsored");
    expect(html).not.toContain("pass reused");
    expect(html).toContain(`href="https://ccdexplorer.io/testnet/transaction/${REAL_TX}"`);
  });
});

describe("the check list says how many checks there really are", () => {
  it("/door's toggle label is the real step count", async () => {
    const { STEP_ORDER } = await import("@/lib/steps");
    const { DoorClient } = await import("@/app/door/DoorClient");
    const html = renderToStaticMarkup(createElement(DoorClient, {}));
    expect(STEP_ORDER.length).toBe(11);
    expect(html).toContain(`All ${STEP_ORDER.length} checks`);
    expect(html).not.toMatch(/All ten checks/);
  });
});
