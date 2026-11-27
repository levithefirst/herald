import { describe, expect, it } from "vitest";
import { article, articles } from "@/lib/articles";
import { articleResource } from "@/lib/crawl";

describe("The Herald Dispatch articles", () => {
  it("has eight real articles, three of them not about Herald", () => {
    const a = articles();
    expect(a.map((x) => x.slug).sort()).toEqual([
      "building-on-a-phone",
      "fast-lane",
      "fee-measurement",
      "grpc-broke",
      "id-proof",
      "pay-per-crawl-small-sites",
      "payer-binding",
      "testnet-faucets",
    ]);
    for (const x of a) {
      expect(x.title.length).toBeGreaterThan(10);
      expect(x.wordCount).toBeGreaterThan(250);
    }
  });
  it("rejects path tricks in slugs", () => {
    expect(article("../README")).toBeNull();
    expect(article("payer-binding")?.title).toContain("paying is the proof");
  });
  it("teaser is the first paragraph only, full text only from produce()", async () => {
    const r = articleResource(article("payer-binding")!);
    const t = (await r.teaser!()) as { teaser: string; text?: string };
    expect(t.text).toBeUndefined();
    expect(t.teaser.split(" ").length).toBeLessThan(80);
    expect(((await r.produce()) as { text: string }).text.length).toBeGreaterThan(1000);
  });
});
