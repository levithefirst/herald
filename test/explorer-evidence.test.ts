import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { explorerBlock, explorerForEvidence, explorerTx } from "@/lib/explorer";
import { CheckList } from "@/components/CheckList";
import type { Check } from "@/lib/badge";

// Values from the real Badged replay on useherald.vercel.app (checks 4, 7 and 8 of the last badged run).
const CARD_HASH = "cbec01d154fdb8223fc30847853bcffa7f14d3b51b03d86911ed3e43b0d8d967";
const PROOF_BLOCK = "302671e7445244dfa9f86444ab72c911a36709454631f7c485295a8f1aa4bc7c";
const BOUGHT_TX = "f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9";

const checks = [
  { step: 4, id: "card", label: "Card untouched", status: "pass", evidence: { agentUri: "https://useherald.vercel.app/cards/visitor-badged-v3.json", heraldHash: CARD_HASH, onChainHash: CARD_HASH, registryHash: CARD_HASH } },
  { step: 7, id: "person", label: "A person stands behind it", status: "pass", evidence: { proof: "dob<=20081126", blockHash: PROOF_BLOCK, reverified: true } },
  { step: 8, id: "payment", label: "Payment", status: "pass", evidence: { pass: "reused", boughtIn: BOUGHT_TX } },
] as unknown as Check[];

describe("evidence links: only real transaction hashes go to /transaction/", () => {
  it("a card hash gets no link", () => {
    for (const k of ["heraldHash", "onChainHash", "registryHash", "sha256", "metadata_hash_hex"]) expect(explorerForEvidence(k, CARD_HASH)).toBeNull();
  });
  it("a block hash links to /block/, never /transaction/", () => {
    const x = explorerForEvidence("blockHash", PROOF_BLOCK)!;
    expect(x.kind).toBe("block");
    expect(x.url).toBe(explorerBlock(PROOF_BLOCK).ccdexplorer);
    expect(x.url).toContain("/block/");
    expect(x.url).not.toContain("/transaction/");
  });
  it("a tx hash under a tx key links to /transaction/", () => {
    for (const k of ["txHash", "boughtIn", "tx", "anchorTx"]) expect(explorerForEvidence(k, BOUGHT_TX)?.url).toBe(explorerTx(BOUGHT_TX).ccdexplorer);
  });
  it("accounts, contracts and badges are still recognised by shape", () => {
    expect(explorerForEvidence("owner", "4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn")?.kind).toBe("account");
    expect(explorerForEvidence("contract", "<12802,0>")?.kind).toBe("contract");
    expect(explorerForEvidence("badge", "JyP9YVUwEXJHHMVD1FZNJ")?.kind).toBe("badge");
  });
  it("non-strings and prose get nothing", () => {
    expect(explorerForEvidence("reverified", true)).toBeNull();
    expect(explorerForEvidence("agentUri", "https://useherald.vercel.app/cards/visitor-badged-v3.json")).toBeNull();
  });

  it("the rendered Badged replay links the bought tx and the proof block, and nothing else as a transaction", () => {
    const html = renderToStaticMarkup(createElement(CheckList, { checks, steps: checks.map((c) => ({ step: c.step, label: c.label })), compact: false }));
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
    expect(hrefs).toContain(`https://ccdexplorer.io/testnet/transaction/${BOUGHT_TX}`);
    expect(hrefs).toContain(`https://ccdexplorer.io/testnet/block/${PROOF_BLOCK}`);
    expect(hrefs.some((h) => h.includes(`/transaction/${CARD_HASH}`))).toBe(false);
    expect(hrefs.some((h) => h.includes(`/transaction/${PROOF_BLOCK}`))).toBe(false);
    // The card hash is still shown, as plain text.
    expect(html).toContain("cbec01d154…d8d967");
    // Every /transaction/ link in the output is the real one.
    expect(hrefs.filter((h) => h.includes("/transaction/"))).toEqual([`https://ccdexplorer.io/testnet/transaction/${BOUGHT_TX}`]);
  });
});
