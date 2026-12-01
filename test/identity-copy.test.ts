import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Every file a person reads: the pages, components, user-facing lib strings, articles and the public docs. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|md)$/.test(f) ? [p] : [];
  });
}
const PUBLIC = [...files("app"), ...files("components"), ...files("content"), "README.md", "lib/badge.ts", "lib/door.ts", "lib/idproof.ts", "lib/golive.generated.ts", "lib/articles.generated.ts", ...["ENCODE-COPY", "SUBMISSION", "X-POST", "DEMO-SCRIPT", "REGISTER", "GO-LIVE", "OUTREACH-DRAFT"].map((d) => `docs/${d}.md`)];

describe("identity copy says 'a real, accountable person', not an age (judge fix 7)", () => {
  it("no '18+', 'over 18', 'eighteen' or 'adult' in anything a person reads", () => {
    const hits: string[] = [];
    for (const f of PUBLIC) {
      readFileSync(f, "utf8")
        .split("\n")
        .forEach((l, i) => {
          if (/^\s*(\*|\/\/|\/\*)/.test(l)) return; // code comments describe the statement itself
          if (/18\+|over 18|over eighteen|eighteen|\breal adult\b|\ban adult\b/i.test(l)) hits.push(`${f}:${i + 1}`);
        });
    }
    expect(hits).toEqual([]);
  });

  it("the person step and the API say it the new way", async () => {
    const src = readFileSync("lib/badge.ts", "utf8");
    expect(src).toContain("A real, accountable person stands behind this agent");
    expect(readFileSync("app/page.tsx", "utf8")).toContain("a real, accountable person stands behind");
  });
});
