import { describe, expect, it } from "vitest";
import { spreadLine } from "@/lib/pricing";
import { DOOR_SCHEMA_VERSION, MemoryReceiptStore, newReceipt, type Receipt } from "@/lib/receipts";

describe("spread line from the settle result", () => {
  it("shows price, sponsored fee, net to the publisher and net cost to Herald", () => {
    expect(spreadLine({ priceAtomic: "7000000", asset: "CCD", sponsorFeeMicroCcd: "5140321" })).toBe(
      "Paid 7 CCD · fee Herald sponsored 5.14 CCD · net to publisher 7 CCD, net cost to Herald 5.14 CCD",
    );
  });
  it("says the fee isn't readable instead of guessing a constant", () => {
    expect(spreadLine({ priceAtomic: "7000000", asset: "CCD", sponsorFeeMicroCcd: null })).toBe("Paid 7 CCD · fee Herald sponsored: not readable yet · net to publisher 7 CCD");
  });
});

describe("replays only show runs on the current door", () => {
  it("a pre-fix row (schema 1) is never returned as the last run", async () => {
    const store = new MemoryReceiptStore();
    const old: Receipt = { ...newReceipt({ badge: "B", verdict: "admitted", reasons: [], checks: [], txHash: "bf32", explorerUrl: null, idpName: null, resource: "headline", source: "demo:badged" }), schemaVersion: 1 };
    await store.add(old);
    expect(await store.lastBySource("demo:badged")).toBeNull();
    const cur = newReceipt({ badge: "B", verdict: "admitted", reasons: [], checks: [], txHash: "1836", explorerUrl: null, idpName: null, resource: "crawl:payer-binding", source: "demo:badged" });
    expect(cur.schemaVersion).toBe(DOOR_SCHEMA_VERSION);
    await store.add(cur);
    expect((await store.lastBySource("demo:badged"))?.txHash).toBe("1836");
  });
});
