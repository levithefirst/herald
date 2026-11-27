import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GO_LIVE_MD } from "@/lib/golive.generated";
import { Markdown } from "@/components/Markdown";

const DOC = readFileSync("docs/GO-LIVE.md", "utf8");

describe("/go-live", () => {
  it("is built from docs/GO-LIVE.md, byte for byte", () => {
    expect(GO_LIVE_MD).toBe(DOC);
  });

  it("has dated plans to 31 Jan 2027, written as plans, with the open partner slot", () => {
    expect(DOC).toMatch(/Everything dated below is a plan, not something that has happened\./);
    for (const d of ["27 Nov 2026", "8 Dec 2026", "31 Dec 2026", "15 Jan 2027", "31 Jan 2027"]) expect(DOC).toContain(`| ${d} |`);
    // Only the two code-only steps are marked done, each with its date; every later row stays a plan.
    expect(DOC.match(/\| 27 Nov 2026 \| \*\*Done\.\*\*/g)).toHaveLength(2);
    expect(DOC).toContain("docs/evidence/mainnet-registry-2026-11-27.md");
    for (const later of ["8 Dec 2026", "31 Dec 2026", "15 Jan 2027", "31 Jan 2027"]) expect(DOC).not.toMatch(new RegExp(`\\| ${later} \\| \\*\\*Done`));
    expect(DOC).toContain("No publisher has signed up; the slot is open.");
    expect(DOC).toContain("First partner slot: open.");
    expect(DOC).toContain("No users, no partners.");
    expect(DOC).toMatch(/contract_info/);
    for (const s of ["## 3. Sponsor account and fees", "## 6. Abuse model", "## 7. Funding", "### Ops checklist before mainnet"]) expect(DOC).toContain(s);
    expect(DOC).toContain("Quote only: Concordium hasn't issued testnet EURR to Herald yet");
  });

  it("renders headings, tables, lists and inline code, and never passes HTML through", () => {
    const html = renderToStaticMarkup(createElement(Markdown, { source: GO_LIVE_MD + "\n\n<script>alert(1)</script> [x](javascript:alert(1))\n" }));
    expect(html).toContain("<h1");
    expect(html).toContain("<table");
    expect(html).toContain("<ul");
    expect(html).toContain("<code");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('href="javascript:');
  });
});
