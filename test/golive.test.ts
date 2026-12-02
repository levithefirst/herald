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

  it("says Done rows happened and the rest is a plan, never that everything is a plan", () => {
    expect(DOC).toContain("Rows marked Done have happened, with evidence; the rest is a plan.");
    expect(DOC).not.toMatch(/everything[^.]*is a plan/i);
    expect(DOC).toContain("No users, no partners.");
    expect(DOC).toContain("First partner slot: open.");
    expect(DOC).toContain("No publisher has signed up; the slot is open.");
    for (const s of ["## 3. Sponsor account and fees", "## 6. Abuse model", "## 7. Funding", "### Ops checklist before mainnet"]) expect(DOC).toContain(s);
    // The to-do list that waited on a person is gone; the plan table is the only forward-looking part.
    expect(DOC).not.toContain("### Before judging");
    expect(DOC).toContain("Quote only: Concordium hasn't issued testnet EURR to Herald yet");
  });

  it("the plan's rows are in date order, and only past rows are Done", () => {
    const table = DOC.slice(DOC.indexOf("## 0."), DOC.indexOf("### What a first outside publisher gets"));
    const rows = [...table.matchAll(/^\| (\d{1,2} \w{3} \d{4}) \| (.*)\|$/gm)].map((m) => ({ at: Date.parse(m[1]!), done: m[2]!.startsWith("**Done.**") }));
    expect(rows.length).toBeGreaterThanOrEqual(7);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.at).toBeGreaterThanOrEqual(rows[i - 1]!.at);
    const today = Date.parse("28 Nov 2026");
    for (const r of rows) if (r.done) expect(r.at).toBeLessThan(today);
    expect(rows.filter((r) => r.done)).toHaveLength(5);
    for (const ev of ["f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888", "82ef3e97edbedea94f536c1680750f72c86d76ff93772f3ceb08a9b7639f327f", "fe369e20e2b81a579e6c3ef0810e7c8b4a9e92d7edb698beb27ccb4e35a0f44d", "npmjs.com/package/herald-door", "mainnet-registry-2026-11-27.md", "mainnet-check-2026-11-27.md"]) expect(table).toContain(ev);
  });

  it("has no line that waits on a person, and its section 3 says who gets what", () => {
    expect(DOC).not.toMatch(/waiting on/i);
    expect(DOC).toContain("the publisher gets the full price, Herald pays the network fee, and Herald earns nothing");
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
