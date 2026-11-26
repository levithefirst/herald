/**
 * Playwright smoke test. CI runs it against `next start`; run it by hand against a deployment:
 *   SMOKE_BASE=https://useherald.vercel.app pnpm test:smoke
 * Covers: / counter, BYO badge (402 or a clear refusal), /receipts at 390 px, JSON 404s, Tester bugs B-2 to B-7.
 */
import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = (process.env.SMOKE_BASE ?? "http://localhost:3100").replace(/\/$/, "");
const BADGE = process.env.SMOKE_BADGE ?? "JyP9YVUwEXJHHMVD1FZNJ";
const CAIP = `ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:${BADGE}`;
let failed = 0;

async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}: ${e instanceof Error ? e.message.split("\n")[0] : e}`);
  }
}
function assert(c: unknown, msg: string): asserts c {
  if (!c) throw new Error(msg);
}

async function getJson(path: string) {
  const r = await fetch(BASE + path, { redirect: "manual" });
  const ct = r.headers.get("content-type") ?? "";
  assert(ct.includes("application/json"), `${path}: content-type ${ct}, status ${r.status}`);
  return { status: r.status, body: (await r.json()) as Record<string, unknown> };
}

async function main() {
  await check("JSON 404 for unknown /api paths", async () => {
    const r = await getJson("/api/does-not-exist/at/all");
    assert(r.status === 404 && r.body.error === "not_found", `got ${r.status}`);
  });
  await check("B-7: /api/check/ answers JSON 400, not a redirect or HTML", async () => {
    const r = await getJson("/api/check/");
    assert(r.status === 400 && r.body.error === "missing_badge", `got ${r.status}`);
  });
  await check("JSON 400 for a malformed badge", async () => {
    const r = await getJson("/api/check/not-a-badge!");
    assert(r.status === 400 && r.body.error === "bad_badge", `got ${r.status}`);
  });
  await check("B-2: unencoded CAIP-19 badge in the path works", async () => {
    const r = await getJson(`/api/check/${CAIP}`);
    assert(r.body.badge === BADGE, `badge ${String(r.body.badge)}`);
  });
  await check("B-2: ?badge= works", async () => {
    const r = await getJson(`/api/check?badge=${encodeURIComponent(CAIP)}`);
    assert(r.body.badge === BADGE, `badge ${String(r.body.badge)}`);
  });
  await check("B-3: step 1 evidence names the source (URL path / query)", async () => {
    const a = await getJson(`/api/check/${BADGE}`);
    const b = await getJson(`/api/check?badge=${BADGE}`);
    const src = (x: Record<string, unknown>) => ((x.checks as { step: number; evidence?: { source?: string } }[])[0]?.evidence?.source ?? "");
    assert(src(a.body) === "URL path", `path source: ${src(a.body)}`);
    assert(src(b.body) === "query", `query source: ${src(b.body)}`);
  });

  const exe = ["/opt/pw-browsers/chromium", process.env.CHROMIUM_PATH].find((p) => p && existsSync(p));
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });

  await check("/ opens on the live door with a counter and REPLAY label", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.getByText(/agents admitted/).waitFor({ timeout: 15000 });
    await p.getByText(/REPLAY/).first().waitFor({ timeout: 15000 });
    await p.close();
  });
  await check("B-6: empty badge submit says 'Paste a badge first'", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "Check a badge" }).last().click();
    await p.getByText("Paste a badge first.").first().waitFor({ timeout: 5000 });
    await p.close();
  });
  await check("BYO badge on /door shows the real 402 or a clear refusal", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    await p.locator("#byo").fill(BADGE);
    await p.getByRole("button", { name: "Knock with it" }).click();
    await p.locator("section[aria-labelledby=byo-h]").getByText(/402: pay|REFUSED|ADMITTED/).first().waitFor({ timeout: 30000 });
    await p.close();
  });
  await check("B-4: /door says only the badged crawler pays", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    await p.getByText(/the only one that pays/).waitFor({ timeout: 5000 });
    await p.getByText(/Never pays/).waitFor({ timeout: 5000 });
    await p.close();
  });
  await check("/receipts at 390 px: no horizontal scroll", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/receipts", { waitUntil: "networkidle" });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(over <= 0, `overflow ${over}px`);
    await p.close();
  });
  await check("B-5: /agents says '0. Accounts' without the operator name", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/agents", { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: "0. Accounts", exact: true }).waitFor({ timeout: 5000 });
    assert(!(await p.content()).includes("Accounts (Grok Bot)"), "old heading still there");
    await p.close();
  });
  await browser.close();
  console.log(failed ? `\n${failed} smoke check(s) failed` : "\nall smoke checks passed");
  process.exit(failed ? 1 : 0);
}
main();
