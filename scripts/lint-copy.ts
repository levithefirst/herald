/** Banned-words lint over README.md, docs/*.md and content/articles/*.md (public copy must sound like a person). */
import { readdirSync, readFileSync, existsSync } from "node:fs";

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
  if (bad.length) {
    console.error("lint:copy FAILED\n" + bad.join("\n"));
    process.exit(1);
  }
  console.log(`lint:copy OK (${files.length} files)`);
}
if (process.argv[1] && process.argv[1].endsWith("lint-copy.ts")) main();
