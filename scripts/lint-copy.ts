/** Banned-words lint over README.md, docs/*.md and content/articles/*.md (public copy must sound like a person). */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

export const BANNED = [
  "excited to share",
  "in today's rapidly evolving",
  "revolutionize",
  "revolutionise",
  "seamless",
  "leverage",
  "unlock",
  "game-changer",
  "game changer",
  "empower",
];

// MASTER_PROMPT.md lists the banned words itself; BRAND.md is copied verbatim.
const SKIP = new Set(["docs/MASTER_PROMPT.md"]);

export function findBanned(text: string): string[] {
  const lower = text.toLowerCase();
  const found = BANNED.filter((w) => lower.includes(w));
  // em dash stacking, e.g. "Fast — private — yours"
  if (/—[^—\n]{0,40}—/.test(text)) found.push("stacked em dashes");
  return found;
}

/**
 * Stale claims that were true once and must not come back. herald-door 0.1.0 is on npm since 27 Nov 2026.
 * Checked in every tracked text file except the historical prompts (docs/FIX_PROMPT*.md) and this lint itself.
 */
export const STALE = ["not on npm"];
const STALE_SKIP = (f: string) => /^docs\/FIX_PROMPT[^/]*\.md$/.test(f) || f === "scripts/lint-copy.ts" || f === "test/lint-copy.test.ts" || f.startsWith("lib/") && f.endsWith(".generated.ts");

export function findStale(text: string): string[] {
  const lower = text.toLowerCase();
  return STALE.filter((w) => lower.includes(w));
}

function trackedTextFiles(): string[] {
  const out = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);
  return out.filter((f) => /\.(md|ts|tsx|json|mjs|js|txt|yml|yaml)$/.test(f) && !STALE_SKIP(f) && existsSync(f));
}

function main() {
  const files = [
    "README.md",
    ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`),
    ...readdirSync("content/articles").filter((f) => f.endsWith(".md")).map((f) => `content/articles/${f}`),
  ];
  const bad: string[] = [];
  for (const f of files) {
    if (SKIP.has(f) || !existsSync(f)) continue;
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((l, i) => {
      for (const w of findBanned(l)) bad.push(`${f}:${i + 1}  "${w}"`);
    });
  }
  for (const f of trackedTextFiles()) {
    readFileSync(f, "utf8")
      .split("\n")
      .forEach((l, i) => {
        for (const w of findStale(l)) bad.push(`${f}:${i + 1}  stale claim "${w}" (herald-door is on npm)`);
      });
  }
  if (bad.length) {
    console.error("lint:copy FAILED\n" + bad.join("\n"));
    process.exit(1);
  }
  console.log(`lint:copy OK (${files.length} files)`);
}
if (process.argv[1] && process.argv[1].endsWith("lint-copy.ts")) main();
