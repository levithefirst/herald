import { describe, expect, it } from "vitest";
import { linesFromChecks, verdictOf } from "@/lib/verdictlines";

const c = (id: string, status: string, evidence?: Record<string, unknown>) => ({ id, status, ...(evidence ? { evidence } : {}) });
const words = (l: ReturnType<typeof linesFromChecks>) => l.map((x) => `${x.what}: ${x.ans}`);

describe("verdict stage lines come only from real checks", () => {
  it("stranger: no badge, one line, ends at no", () => {
    expect(words(linesFromChecks([c("badge", "fail")]))).toEqual(["badge shown at the door: no"]);
  });
  it("revoked: stops at the revocation", () => {
    expect(words(linesFromChecks([c("badge", "pass"), c("registry", "pass"), c("active", "fail")]))).toEqual(["badge found in Agent Registry: yes", "badge not revoked: no"]);
  });
  it("stolen badge: passes the ID proof, fails on the payer", () => {
    const l = linesFromChecks(["badge", "registry", "active", "card", "wellformed", "linked", "person", "payment"].map((id) => c(id, "pass")).concat([c("payer", "fail")]));
    expect(words(l)).toEqual(["badge found in Agent Registry: yes", "badge not revoked: yes", "Concordium ID proof valid: yes", "paid from the badge's own wallet: no"]);
  });
  it("badged with a pass reuse: says reused and links the tx that bought it, never claims a new payment", () => {
    const l = linesFromChecks([
      ...["badge", "registry", "active", "card", "wellformed", "linked", "person"].map((id) => c(id, "pass")),
      c("payment", "pass", { pass: "reused", boughtIn: "8f1d", ccdexplorer: "https://ccdexplorer.io/testnet/transaction/8f1d" }),
      c("payer", "pass"),
      c("settle", "skip"),
      c("admitted", "pass"),
    ]);
    expect(l).toHaveLength(5);
    expect(l.at(-1)).toEqual({ key: "settle", what: "x402 pass reused, no new payment", ans: "yes", href: "https://ccdexplorer.io/testnet/transaction/8f1d" });
  });
  it("badged with a fresh payment: paid, fee sponsored, with the tx link", () => {
    const l = linesFromChecks([c("registry", "pass"), c("active", "pass"), c("person", "pass"), c("payer", "pass"), c("settle", "pass", { txHash: "ab", ccdexplorer: "https://x/ab" })]);
    expect(l.at(-1)).toMatchObject({ what: "x402 pass paid, fee sponsored", ans: "yes", href: "https://x/ab" });
  });
  it("a pinned replay with only a tx shows one paid line; nothing else is invented", () => {
    expect(words(linesFromChecks([], { txHash: "18367571", explorerUrl: "https://x" }))).toEqual(["x402 pass paid, fee sponsored: yes"]);
    expect(linesFromChecks([])).toEqual([]);
  });
  it("never more than five lines", () => {
    const all = ["badge", "registry", "active", "card", "wellformed", "linked", "person", "payment", "payer"].map((id) => c(id, "pass")).concat([c("settle", "pass", { txHash: "x" })]);
    expect(linesFromChecks(all).length).toBeLessThanOrEqual(5);
  });

  it("a free-lane or throttled stranger row reads as the free tier, not a refusal", () => {
    const row = (lane: string) => ({ verdict: "refused", checks: [{ id: "badge", evidence: { lane } }] });
    expect(verdictOf(row("free"))).toBe("free");
    expect(verdictOf(row("throttled"))).toBe("throttled");
    expect(verdictOf({ verdict: "refused", checks: [] })).toBe("refused");
    expect(verdictOf(null)).toBe(null);
  });
});
