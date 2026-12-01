/** Fails if any brand file is missing or an SVG still marks itself PLACEHOLDER. */
import { existsSync, readFileSync } from "node:fs";

export const BRAND_FILES = [
  "herald-icon.svg",
  "herald-icon-dark.svg",
  "herald-wordmark.svg",
  "herald-lockup.svg",
  "herald-lockup-dark.svg",
  "favicon.ico",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "og-image.png",
];

const missing: string[] = [];
const placeholder: string[] = [];
for (const f of BRAND_FILES) {
  const p = `public/brand/${f}`;
  if (!existsSync(p)) {
    missing.push(f);
    continue;
  }
  if (f.endsWith(".svg")) {
    const svg = readFileSync(p, "utf8");
    const meta = svg.match(/<metadata>([\s\S]*?)<\/metadata>/)?.[1] ?? "";
    if (/PLACEHOLDER/.test(meta)) placeholder.push(f);
  }
}
if (missing.length || placeholder.length) {
  if (missing.length) console.error("brand:check missing: " + missing.join(", "));
  if (placeholder.length) console.error("brand:check still PLACEHOLDER: " + placeholder.join(", "));
  process.exit(1);
}
console.log(`brand:check OK, ${BRAND_FILES.length} files present, none marked PLACEHOLDER`);
