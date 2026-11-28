import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isRevoked, RevokedBanner } from "@/components/RevokedBanner";
import { REASONS } from "@/lib/badge";

const revoked = [
  { id: "badge", status: "pass" },
  { id: "active", status: "fail", detail: REASONS.revoked, evidence: { tokenId: "1523", status: "Revoked", revokeTx: "05f40c7a09ae4e16ac6ce1953eaabccad23848f4c3f0f12b572859660a64134e" } },
];

describe("badge revoked banner (judge fix 5)", () => {
  it("shows a red BADGE REVOKED banner with the revoke tx", () => {
    const html = renderToStaticMarkup(createElement(RevokedBanner, { checks: revoked, reasons: [REASONS.revoked] }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("BADGE REVOKED");
    expect(html).toContain("bg-seal");
    expect(html).toContain("token 1523");
    expect(html).toContain("https://ccdexplorer.io/testnet/transaction/05f40c7a09ae4e16ac6ce1953eaabccad23848f4c3f0f12b572859660a64134e");
  });
  it("only for a revoked badge", () => {
    expect(isRevoked([{ id: "active", status: "pass" }])).toBe(false);
    expect(isRevoked([{ id: "card", status: "fail", detail: "x" }], ["The agent's card was changed after it was registered."])).toBe(false);
    expect(isRevoked([], [REASONS.revoked])).toBe(true);
    expect(renderToStaticMarkup(createElement(RevokedBanner, { checks: [{ id: "active", status: "pass" }], reasons: [] }))).toBe("");
  });
});
