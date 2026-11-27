import { describe, expect, it } from "vitest";
import { AccountAddress, CcdAmount } from "@concordium/web-sdk";
import { factsFromSummary, settleFacts } from "@/lib/chain";
import { paidLine, spreadLine } from "@/lib/pricing";
import { MemoryReceiptStore, newReceipt } from "@/lib/receipts";
import { backfillFees } from "@/lib/feebackfill";
import type { Check } from "@/lib/badge";

const SPONSOR = "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X";
const TX = "b34c9f11ba39723aaa18c1427bb7c2c0bfb68c46dd8b092726c41410f0d88d5f";
/** Shaped like the SDK 12 summary for tx b34c9f11…: sponsor.cost is a CcdAmount, sponsor.sponsor an AccountAddress. */
const SUMMARY = { cost: 0n, sender: AccountAddress.fromBase58("4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ"), sponsor: { sponsor: AccountAddress.fromBase58(SPONSOR), cost: CcdAmount.fromMicroCcd(4997954n) } };

describe("sponsored fee from the real SDK summary shape (r2f(4))", () => {
  it("reads 4997954 microCCD and the sponsor's base58 address", () => {
    expect(factsFromSummary(SUMMARY)).toEqual({ senderCostMicroCcd: "0", sponsor: SPONSOR, sponsorCostMicroCcd: "4997954" });
    // The bug: CcdAmount.toString() is CCD ("4.997954"), which the old code read as microCCD.
    expect(String(SUMMARY.sponsor.cost)).toBe("4.997954");
  });

  it("an unsponsored or odd summary gives null, not zero", () => {
    expect(factsFromSummary({ cost: 1200n })).toEqual({ senderCostMicroCcd: "1200", sponsor: null, sponsorCostMicroCcd: null });
    expect(factsFromSummary({ sponsor: { sponsor: "x", cost: "4.99" } })).toEqual({ senderCostMicroCcd: null, sponsor: null, sponsorCostMicroCcd: null });
  });

  it("waits for finalization before reading the fee", async () => {
    let calls = 0;
    const grpc = { getBlockItemStatus: async () => (++calls < 3 ? { status: "committed" } : { status: "finalized", outcome: { summary: SUMMARY } }) };
    const f = await settleFacts(TX, grpc as never, { attempts: 4, delayMs: 1 });
    expect(calls).toBe(3);
    expect(f?.sponsorCostMicroCcd).toBe("4997954");
    expect(await settleFacts(TX, { getBlockItemStatus: async () => ({ status: "received" }) } as never, { attempts: 2, delayMs: 1 })).toBeNull();
  });

  it("the receipt line shows about 5.00 CCD, and unknown is never shown as 0.00", () => {
    expect(spreadLine({ priceAtomic: "7000000", asset: "CCD", sponsorFeeMicroCcd: "4997954", payee: "publisher" })).toBe("Paid 7 CCD · fee Herald sponsored 5.00 CCD · net to publisher 7 CCD, net cost to Herald 5.00 CCD");
    for (const bad of [null, "0", "abc"]) expect(spreadLine({ priceAtomic: "7000000", asset: "CCD", sponsorFeeMicroCcd: bad })).toBe("Paid 7 CCD · fee Herald sponsored: not readable yet · net to publisher 7 CCD");
    expect(paidLine({ priceAtomic: "7000000", asset: "CCD", sponsorFeeMicroCcd: "0", measured: false, maxUses: 50 })).toContain("not readable");
  });
});

describe("receipts:backfill-fees", () => {
  const checks = (fee: string | null): Check[] => [
    { step: 7, id: "payment", label: "Payment", status: "pass", evidence: { amountMicroCcd: "7000000", asset: "CCD" } },
    { step: 9, id: "settle", label: "Settled", status: "pass", evidence: { txHash: TX, sponsorFeeMicroCcd: fee } },
  ];
  async function store() {
    const s = new MemoryReceiptStore();
    await s.add(newReceipt({ badge: "b", verdict: "admitted", reasons: ["Paid 7 CCD · fee Herald sponsored 0.00 CCD · net to publisher 7 CCD, net cost to Herald 0.00 CCD"], checks: checks("4"), txHash: TX, explorerUrl: "e", idpName: null, resource: "crawl:payer-binding", source: "api" }));
    await s.add(newReceipt({ badge: "b", verdict: "admitted", reasons: ["Paid 7 CCD · fee Herald sponsored 5.00 CCD · net to publisher 7 CCD, net cost to Herald 5.00 CCD"], checks: checks("4997954"), txHash: "c".repeat(64), explorerUrl: "e", idpName: null, resource: "crawl:x", source: "api" }));
    return s;
  }
  const facts = async (tx: string) => (tx === TX ? factsFromSummary(SUMMARY) : null);

  it("dry run changes nothing and lists the 0.00 row", async () => {
    const s = await store();
    const rows = await backfillFees(s, facts, { send: false });
    expect(rows.map((r) => r.status).sort()).toEqual(["ok", "would_fix"]);
    expect((await s.listPaid(10)).find((r) => r.txHash === TX)!.reasons[0]).toContain("0.00 CCD");
  });

  it("--send rewrites only the broken row from the chain's fee", async () => {
    const s = await store();
    await backfillFees(s, facts, { send: true });
    const r = (await s.listPaid(10)).find((x) => x.txHash === TX)!;
    expect(r.reasons[0]).toBe("Paid 7 CCD · fee Herald sponsored 5.00 CCD · net to publisher 7 CCD, net cost to Herald 5.00 CCD");
    expect(r.checks.find((c) => c.id === "settle")!.evidence).toMatchObject({ sponsorFeeMicroCcd: "4997954", sponsor: SPONSOR });
  });

  it("a row whose fee the chain can't give stays as it was and is reported unreadable", async () => {
    const s = await store();
    const rows = await backfillFees(s, async () => null, { send: true });
    expect(rows.find((r) => r.txHash === TX)!.status).toBe("unreadable");
    expect((await s.listPaid(10)).find((x) => x.txHash === TX)!.reasons[0]).toContain("0.00 CCD");
  });
});
