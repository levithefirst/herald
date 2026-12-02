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
const PUBLIC = [...files("app"), ...files("components"), ...files("content"), "README.md", "lib/badge.ts", "lib/door.ts", "lib/idproof.ts", "lib/proveflow.ts", "lib/golive.generated.ts", "lib/articles.generated.ts", ...["ENCODE-COPY", "SUBMISSION", "DEMO-SCRIPT", "REGISTER", "GO-LIVE"].map((d) => `docs/${d}.md`)];

/** The one way Herald says what the identity step shows. */
const PHRASE = "a real person, over 18, birthday never shown";

/** Lines that describe the statement in code (comments) are exempt. */
const isComment = (l: string) => /^\s*(\*|\/\/|\/\*)/.test(l);

describe(`identity copy says '${PHRASE}', the same way everywhere`, () => {
  it("any age wording is only ever inside that exact phrase", () => {
    const hits: string[] = [];
    for (const f of PUBLIC) {
      readFileSync(f, "utf8")
        .split("\n")
        .forEach((l, i) => {
          if (isComment(l)) return;
          // Take the canonical phrase out, then nothing about age may be left.
          const rest = l.replace(/a real person, over 18, birthday never shown/gi, "");
          if (/18\+|over 18|over eighteen|eighteen|\breal adult\b|\ban adult\b/i.test(rest)) hits.push(`${f}:${i + 1}`);
        });
    }
    expect(hits).toEqual([]);
  });

  it("the older 'real, accountable person' wording is gone from everything a person reads", () => {
    const hits: string[] = [];
    for (const f of PUBLIC) {
      readFileSync(f, "utf8")
        .split("\n")
        .forEach((l, i) => {
          if (isComment(l)) return;
          if (/real, accountable person/i.test(l)) hits.push(`${f}:${i + 1}`);
        });
    }
    expect(hits).toEqual([]);
  });

  it("the key pages and docs carry the phrase", () => {
    for (const f of ["app/page.tsx", "app/prove/page.tsx", "app/prove/[badge]/page.tsx", "app/door/DoorClient.tsx", "README.md", "docs/SUBMISSION.md", "docs/ENCODE-COPY.md", "lib/badge.ts", "lib/door.ts"]) {
      expect(readFileSync(f, "utf8").toLowerCase(), f).toContain(PHRASE);
    }
  });

  it("the person step and the API say it", () => {
    expect(readFileSync("lib/badge.ts", "utf8")).toContain("A real person, over 18, birthday never shown, stands behind this agent");
    expect(readFileSync("lib/door.ts", "utf8")).toContain("A real person, over 18, birthday never shown, proved with Concordium ID");
  });
});
