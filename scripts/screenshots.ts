/**
 * Screenshots of /, /door, /receipts, /agents at 412x915 (Pixel 7 width) and 1440x900.
 *   SCREENSHOT_BASE=http://localhost:3100 pnpm tsx scripts/screenshots.ts
 * Also fails if any page scrolls horizontally at 412 px.
 */
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = (process.env.SCREENSHOT_BASE ?? "http://localhost:3000").replace(/\/$/, "");
const PAGES = ["/", "/door", "/receipts", "/agents"];
const SIZES = [
  { w: 412, h: 915 },
  { w: 1440, h: 900 },
];

async function main() {
  mkdirSync("screenshots", { recursive: true });
  const exe = ["/opt/pw-browsers/chromium", process.env.CHROMIUM_PATH].find((p) => p && existsSync(p));
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  let bad = 0;
  for (const s of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.w < 500 ? 2 : 1 });
    for (const p of PAGES) {
      const page = await ctx.newPage();
      await page.goto(BASE + p, { waitUntil: "networkidle" });
      const name = `screenshots/${p === "/" ? "home" : p.slice(1)}-${s.w}x${s.h}.png`;
      await page.screenshot({ path: name, fullPage: true });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      console.log(`${overflow > 0 ? "OVERFLOW" : "ok      "} ${name}${overflow > 0 ? ` (+${overflow}px)` : ""}`);
      if (overflow > 0) bad++;
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
}
main();
