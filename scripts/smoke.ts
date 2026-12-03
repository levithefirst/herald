/**
 * Playwright smoke test. CI runs it against `next start`; run it by hand against a deployment:
 *   SMOKE_BASE=https://useherald.vercel.app pnpm test:smoke
 * Covers: / counter, BYO badge (402 or a clear refusal), /receipts at 390 px, JSON 404s, Tester bugs B-2 to B-7.
 */
import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = (process.env.SMOKE_BASE ?? "http://localhost:3100").replace(/\/$/, "");
const BADGE = process.env.SMOKE_BADGE ?? "JyP9YVUwEXJHHMVD1FZNJ";
/** Live mode (`pnpm test:smoke:live`): read-only checks against a real deployment, strict about the 402 terms, no payments. */
const LIVE = process.env.SMOKE_LIVE === "1";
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

  await check("BYO badge API answers 200 JSON with the free steps" + (LIVE ? " and the real 402 terms" : ""), async () => {
    const r = await getJson(`/api/byo?badge=${BADGE}`);
    assert(r.status === 200, `status ${r.status}: ${JSON.stringify(r.body).slice(0, 160)}`);
    const steps = (r.body.checks as { step: number }[]).map((c) => c.step);
    assert(steps.length >= 1 && steps.includes(1), `checks ${steps.join(",")}`);
    if (LIVE) {
      assert([1, 2, 3, 4, 5, 6, 7].every((n) => steps.includes(n)), `steps 1-7 missing: ${steps.join(",")}`);
      const q = r.body.quote as { price?: { display?: string }; payTo?: string; feePayer?: string } | null;
      assert(q && q.price?.display && q.payTo && q.feePayer, `no 402 terms: ${JSON.stringify(r.body.reasons)}`);
    }
  });
  await check("BYO badge API takes the CAIP-19 form", async () => {
    const r = await getJson(`/api/byo?badge=${encodeURIComponent(CAIP)}`);
    assert(r.status === 200 && r.body.badge === BADGE, `status ${r.status}, badge ${String(r.body.badge)}`);
  });
  if (!LIVE) {
    // Locally there's no agent wallet; live this would start a real (paying) run, so it's skipped there.
    await check("/api/demo/llm without a wallet answers clear JSON, not a 500", async () => {
      const r = await fetch(BASE + "/api/demo/llm", { method: "POST" });
      assert(r.status !== 500, "500");
      assert((r.headers.get("content-type") ?? "").includes("application/json"), `content-type ${r.headers.get("content-type")}`);
      const b = (await r.json()) as { message?: string };
      assert(b.message && !/\/var\/task|ENOENT/.test(b.message), `message ${b.message}`);
    });
  }
  await check("/ replay tiles never show a pre-fix row (only the current door's schema)", async () => {
    const r = await getJson("/api/demo/last");
    const rows = Object.values(r.body.last as Record<string, { schemaVersion?: number; txHash?: string | null } | null>).filter(Boolean);
    for (const row of rows) assert(row!.schemaVersion === 2, `stale row ${JSON.stringify(row).slice(0, 120)}`);
    assert(!rows.some((x) => x!.txHash?.startsWith("bf32ec8e")), "the old 1 CCD admission is still pinned");
  });
  await check("publisher proxy: /api/p/dispatch/<slug> answers like /api/crawl/<slug>; unknown publisher is a JSON 404", async () => {
    const a = await fetch(`${BASE}/api/p/dispatch/payer-binding`, { headers: { "x-forwarded-for": "203.0.113.77" } });
    const b = await fetch(`${BASE}/api/crawl/payer-binding`, { headers: { "x-forwarded-for": "203.0.113.78" } });
    assert(a.status === b.status, `proxy ${a.status} vs crawl ${b.status}`);
    const aj = (await a.json()) as { title?: string };
    assert(!!aj.title, "no article title through the proxy");
    const n = await fetch(`${BASE}/api/p/nobody/x`);
    assert(n.status === 404 && (await n.json()).error === "unknown_publisher", "unknown publisher not a JSON 404");
  });
  await check("EURR door: quote-only banner on the 402 path, and a payment is refused before the facilitator", async () => {
    const q = await fetch(`${BASE}/api/p/dispatch-eurr/payer-binding`, { headers: { "x-agent-badge": BADGE } });
    const qj = (await q.json()) as { banner?: string };
    assert(q.headers.get("x-herald-quote-only") === "true" && /Quote only/.test(qj.banner ?? ""), `no banner (${q.status})`);
    const p = await fetch(`${BASE}/api/p/dispatch-eurr/payer-binding`, { headers: { "x-agent-badge": BADGE, "payment-signature": "e30=" } });
    assert(p.status === 403 && (await p.json()).error === "quote_only", `payment not refused (${p.status})`);
  });
  await check("two badge-less knocks on /api/door/headline raise refusedWithoutBadge by at least two", async () => {
    const before = (await getJson("/api/stats")).body as { refusedWithoutBadge: number };
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`${BASE}/api/door/headline`);
      assert(r.status === 403, `knock ${i + 1}: ${r.status}`);
    }
    const after = (await getJson("/api/stats")).body as { refusedWithoutBadge: number };
    assert(after.refusedWithoutBadge >= before.refusedWithoutBadge + 2, `${before.refusedWithoutBadge} -> ${after.refusedWithoutBadge}`);
  });
  await check("first paint: /door's raw HTML agrees with /api/demo/status about the model", async () => {
    const html = await (await fetch(`${BASE}/door`)).text();
    const st = (await getJson("/api/demo/status")).body as { agent?: { liveModel?: boolean } };
    if (st.agent?.liveModel) assert(!html.includes("No model is configured"), "HTML says no model, status says liveModel: true");
    else assert(html.includes("No model is configured"), "HTML claims a model, status says none");
  });
  await check("first paint: /'s raw HTML shows the real last run, not an empty state", async () => {
    const html = await (await fetch(`${BASE}/`)).text();
    const last = (await getJson("/api/demo/last")).body as { last: Record<string, unknown> };
    if (Object.values(last.last).some((r) => r)) assert(!html.includes("No run on the current door yet"), "HTML says no run, /api/demo/last has runs");
    assert(!html.includes("Counting…"), "HTML still says Counting…");
  });
  await check("/receipts: HTML under 60 KB, and under 3 s on the second of two loads", async () => {
    const t = async () => {
      const start = Date.now();
      const r = await fetch(`${BASE}/receipts`);
      const html = await r.text();
      return { ms: Date.now() - start, kb: Buffer.byteLength(html) / 1024 };
    };
    await t();
    const second = await t();
    console.log(`      /receipts: ${second.kb.toFixed(1)} KB, ${second.ms} ms (second load)`);
    assert(second.kb <= 60, `HTML is ${second.kb.toFixed(1)} KB`);
    assert(second.ms <= 3000, `second load took ${second.ms} ms`);
  });
  await check("free-tier cap: four badge-less hits from one client, the 4th is a 429 with the fast lane", async () => {
    // Locally there's no Vercel header, so a unique x-forwarded-for stands in for one client. Live, Vercel keys on
    // the real client IP; an egress that rotates IPs (some sandboxes do) shows up as several keys.
    const ip = `198.51.100.${100 + Math.floor(Math.random() * 150)}`;
    const res: { status: number; counter: string | null }[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${BASE}/api/crawl/fast-lane`, { headers: LIVE ? {} : { "x-forwarded-for": ip } });
      res.push({ status: r.status, counter: r.headers.get("x-herald-counter") });
      await r.arrayBuffer();
    }
    console.log(`      free tier: ${res.map((r) => r.status).join(", ")} (counter: ${res.map((r) => r.counter).join(", ")})`);
    if (LIVE) assert(res.every((r) => r.counter === "neon"), "the window counter isn't shared (memory)");
    assert(res.some((r) => r.status === 429), "no 429 after four badge-less hits");
  });
  await check("/api/stats and /api/mcp answer without errors", async () => {
    const s = await getJson("/api/stats");
    assert(s.status === 200, `stats ${s.status}`);
    const m = await fetch(BASE + "/api/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
    assert(m.status === 200, `mcp ${m.status}`);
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
  await check("front page: the Stranger shows its last real run or the badge-less counter, not 'No real run'", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "Stranger", exact: true }).click();
    // Since r3(5) a demo stranger run writes its replay row (free tier); before any run the stage shows the counter.
    // All verdict words sit in the DOM (they swap by opacity), so read only the one that is on.
    const stage = p.getByTestId("verdict-stage").first();
    const on = ((await stage.locator('.verdict-word[data-on="true"]').textContent()) ?? "").trim();
    assert(/free tier/i.test(on), `stranger verdict is "${on}"`);
    assert(!((await stage.textContent()) ?? "").includes("No real run of this visitor"), "stage says no run");
    await p.close();
  });
  await check("/ : the CIS-8 example button checks a badge with a linked Ethereum key", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "See a badge with a linked Ethereum key (CIS-8)" }).click();
    await p.getByText(/Also runs as 0x4510/i).first().waitFor({ timeout: 20000 });
    await p.close();
  });
  await check("a revoked badge gets the red BADGE REVOKED banner on / and /door", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.locator("#badge").fill("JyP9YUPTJVoMTEFUo5pVZ");
    await p.getByRole("button", { name: "Check a badge" }).click();
    await p.getByTestId("revoked-banner").first().waitFor({ timeout: 20000 });
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    await p.locator("#byo").fill("JyP9YUPTJVoMTEFUo5pVZ");
    await p.getByRole("button", { name: "Knock with it" }).click();
    await p.locator("section[aria-labelledby=byo-h]").getByTestId("revoked-banner").waitFor({ timeout: 20000 });
    await p.close();
  });
  await check("/: the how-it-works ledger has the x402 spec callout with its link", async () => {
    const html = await (await fetch(BASE + "/")).text();
    assert(html.includes('data-testid="x402-callout"') && html.includes("https://docs.x402.org/core-concepts/http-402"), "no x402 spec callout");
  });
  await check("B-6: empty badge submit says 'Paste a badge first'", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "Check a badge" }).last().click();
    await p.getByText("Paste a badge first.").first().waitFor({ timeout: 5000 });
    await p.close();
  });
  await check("/door with zero input: the CIS-8 linked badge is preselected and checked" + (LIVE ? ", passes, and gets the real 402" : ""), async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    const byo = p.locator("section[aria-labelledby=byo-h]");
    assert((await p.locator("#byo").inputValue()) === "JyP9Yc3ppgHrG6uzTNRAd", "CIS-8 badge isn't preselected");
    await byo.getByText(/Also runs as 0x4510/i).first().waitFor({ timeout: 30000 });
    if (LIVE) await byo.getByText(/402: pay/).first().waitFor({ timeout: 30000 });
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
  await check("/door replay: Stranger shows a run or the counter, Badged shows a tx or the pass-buying tx", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    await p.getByLabel("Replay last run").check();
    await p.getByRole("button", { name: /^Stranger/ }).click();
    await p.waitForTimeout(800);
    assert(!(await p.content()).includes("No real run yet"), "Stranger replay says 'No real run yet'");
    await p.getByRole("button", { name: /^Badged/ }).click();
    await p.waitForTimeout(800);
    const html = await p.content();
    assert(/tx [0-9a-f]{64}/.test(html) || html.includes("Pass bought in tx"), "Badged replay shows no payment hash");
    await p.close();
  });
  await check("/door replay: only real transaction hashes link to /transaction/, a card hash never does, the proof block links to /block/", async () => {
    const last = (await (await fetch(BASE + "/api/demo/last")).json()) as { last: { badged: { checks: { evidence?: Record<string, unknown> }[] } | null } };
    const evidence = (last.last.badged?.checks ?? []).flatMap((c) => Object.entries(c.evidence ?? {}));
    const hex = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
    const notTx = evidence.filter(([k, v]) => hex(v) && !["txHash", "boughtIn", "tx", "anchorTx"].includes(k) && k !== "blockHash").map(([, v]) => v as string);
    const blocks = evidence.filter(([k, v]) => hex(v) && k === "blockHash").map(([, v]) => v as string);
    const p = await phone.newPage();
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    await p.getByLabel("Replay last run").check();
    await p.getByRole("button", { name: /^Badged/ }).click();
    await p.waitForTimeout(800);
    const hrefs = await p.$$eval("a", (as) => as.map((a) => (a as HTMLAnchorElement).href));
    for (const h of notTx) assert(!hrefs.some((x) => x.includes(`/transaction/${h}`)), `a card hash is linked as a transaction: ${h.slice(0, 10)}`);
    for (const b of blocks) {
      assert(!hrefs.some((x) => x.includes(`/transaction/${b}`)), "the proof block is linked as a transaction");
      assert(hrefs.some((x) => x.includes(`/block/${b}`)), "the proof block has no /block/ link");
    }
    await p.close();
  });
  await check("/prove (no badge) is a real page that links to /register and the demo badge", async () => {
    const r = await fetch(BASE + "/prove");
    assert(r.status === 200, `/prove answered ${r.status}`);
    const html = await r.text();
    assert(html.includes('href="/register"'), "no link to /register");
    assert(html.includes(`href="/prove/${BADGE}"`), "no link to the demo badge");
  });
  await check("/register renders its form, and the owner lookup names the demo badge's owner", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/register", { waitUntil: "networkidle" });
    await p.getByLabel("Name your agent").waitFor({ timeout: 5000 });
    await p.getByRole("button", { name: /Connect wallet and register/ }).waitFor({ timeout: 5000 });
    await p.close();
    const o = await getJson(`/api/id/owner/${BADGE}`);
    assert(o.status === 200 && typeof o.body.owner === "string" && /^[2-4][1-9A-HJ-NP-Za-km-z]{49}$/.test(o.body.owner), `owner lookup gave ${JSON.stringify(o.body).slice(0, 120)}`);
  });
  await check("/prove/<badge> with a different wallet account says so and never opens the proof request", async () => {
    const p = await phone.newPage();
    await p.addInitScript(`window.__calls = []; window.concordium = { connect: async () => (window.__calls.push("connect"), "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8"), getMostRecentlySelectedAccount: async () => "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8", requestVerifiablePresentation: async () => { window.__calls.push("popup"); throw new Error("User rejected"); } };`);
    await p.goto(BASE + `/prove/${BADGE}`, { waitUntil: "networkidle" });
    await p.getByRole("button", { name: /Prove with Concordium Browser Wallet/ }).click();
    await p.getByTestId("owner-mismatch").waitFor({ timeout: 30000 });
    assert((await p.getByTestId("owner-mismatch").getByRole("link").getAttribute("href")) === "/register", "mismatch message doesn't link to /register");
    const calls = await p.evaluate(() => (window as unknown as { __calls: string[] }).__calls);
    assert(!calls.includes("popup"), "the proof request was opened for the wrong account");
    await p.close();
  });
  await check("agent cards of /register: unknown ids 404" + (LIVE ? "; a prepared card is served byte for byte and hashes to what the wallet would pin" : ""), async () => {
    const miss = await fetch(`${BASE}/api/vcards/4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn/ffffffffffffffff`);
    assert(miss.status === 404, `unknown card answered ${miss.status}`);
    if (!LIVE) return;
    // Live only: the real registry service and the real chain node are needed to prepare a registration. Nothing is signed or sent.
    const owner = "4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn";
    const r = await fetch(`${BASE}/api/register/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner, name: "Smoke test" }) });
    const j = (await r.json()) as { step?: string; card?: { url: string; sha256: string }; tx?: { receiveName: string; contract: { index: number; subindex: number }; parameters: { agent_uri?: { Some?: string[] } }; schema: string }; message?: string };
    assert(r.status === 200 && j.step === "register" && j.card && j.tx, `prepare answered ${r.status}: ${j.message ?? JSON.stringify(j).slice(0, 160)}`);
    assert(j.tx.receiveName === "CIS-8004.register" && j.tx.contract.index === 12802 && j.tx.contract.subindex === 0, "not a register call to <12802,0>");
    assert(j.tx.schema.length > 100, "no module schema for the wallet");
    assert(j.tx.parameters.agent_uri?.Some?.[0] === j.card.url, "the transaction doesn't point at the prepared card");
    const card = await fetch(j.card.url);
    const bytes = Buffer.from(await card.arrayBuffer());
    const { createHash } = await import("node:crypto");
    assert(card.status === 200 && createHash("sha256").update(bytes).digest("hex") === j.card.sha256, "the served card doesn't hash to the pinned value");
    const st = await getJson(`/api/register/status?owner=${owner}`);
    assert(st.status === 200 && ["none", "registered", "ready"].includes(String(st.body.stage)), `status gave ${JSON.stringify(st.body)}`);
  });
  await check("/ : the Badged replay is the real paid run with its settlement, labelled REPLAY", async () => {
    const last = (await (await fetch(BASE + "/api/demo/last")).json()) as { last: { badged: { txHash: string | null; checks: { id: string; status: string; evidence?: Record<string, unknown> }[] } | null } };
    const b = last.last.badged;
    assert(b && /^[0-9a-f]{64}$/.test(b.txHash ?? ""), "the Badged replay has no transaction of its own");
    assert(b.checks.some((c) => c.id === "settle" && c.status === "pass"), "the Badged replay has no settlement step");
    assert(!b.checks.some((c) => c.evidence?.pass === "reused"), "the Badged replay is a pass reuse");
    const html = await (await fetch(BASE + "/")).text();
    assert(html.includes("REPLAY"), "no REPLAY label");
    assert(html.includes("x402 pass paid, fee sponsored"), "the stage doesn't show the settlement line");
    assert(!html.includes("x402 pass reused"), "the stage shows a pass reuse");
    assert(html.includes(`/transaction/${b.txHash}`), "the settlement transaction isn't linked");
  });
  await check("/ : the hero shows a live count of paid admissions", async () => {
    const html = (await (await fetch(BASE + "/")).text()).replace(/<!-- -->/g, "");
    const m = html.match(/data-testid="paid-count"[^>]*>.*?<span[^>]*>([\d,]+)<\/span><span[^>]*>paid (admission|admissions) at the door so far, on testnet/);
    assert(m, "the hero has no paid-admission count");
    const n = Number(m[1]!.replace(/,/g, ""));
    assert(Number.isInteger(n) && n >= 1, `the count is ${m[1]}`);
  });
  await check("/api/stats and the README badge carry the live paid-admission count, and they agree", async () => {
    const st = await getJson("/api/stats");
    const n = st.body.paidAdmissions;
    assert(typeof n === "number" && n >= 1, `paidAdmissions is ${String(n)}`);
    const r = await fetch(BASE + "/api/paid-admissions.svg");
    assert(r.status === 200 && (r.headers.get("content-type") ?? "").includes("image/svg+xml"), `the badge answered ${r.status}`);
    const svg = await r.text();
    const shown = svg.match(/<title>paid admissions on testnet: ([\d,]+)<\/title>/)?.[1];
    assert(shown, "the badge shows no number");
    // Two reads a moment apart: a new paid run can land in between, so allow one.
    assert(Math.abs(Number(shown.replace(/,/g, "")) - n) <= 1, `badge ${shown} vs stats ${n}`);
  });
  await check("/publish shows the measured attack table, with the numbers from docs/attacks.json", async () => {
    const { readFileSync } = await import("node:fs");
    const { outOf, totals } = await import("../lib/attacks");
    const run = JSON.parse(readFileSync("docs/attacks.json", "utf8")) as import("../lib/attacks").AttackRun;
    const t = totals(run);
    const html = (await (await fetch(BASE + "/publish")).text()).replace(/<!-- -->/g, "");
    assert(html.includes('data-testid="attack-table"'), "no attack table on /publish");
    assert(html.includes(outOf(t.herald)) && html.includes(outOf(t.naive)), `the totals ${outOf(t.herald)} / ${outOf(t.naive)} aren't on the page`);
    assert(html.includes("A pass is a ticket"), "the not-covered note is missing");
  });
  await check("/go-live: no to-do lines, and mainnet links say mainnet", async () => {
    const html = await (await fetch(BASE + "/go-live")).text();
    assert(!/waiting on/i.test(html) && !/Before judging/i.test(html), "a to-do line is still on /go-live");
    const mainnet = [...html.matchAll(/<a [^>]*href="https:\/\/ccdexplorer\.io\/mainnet[^"]*"[^>]*>/g)].map((m) => m[0]);
    assert(mainnet.length > 0, "no mainnet links on /go-live");
    for (const a of mainnet) assert(/\(mainnet\)/.test(a) && !/\(testnet\)/.test(a), `a mainnet link is titled testnet: ${a.slice(0, 120)}`);
  });
  await check("/publish says remoteCheckEngine is log-only and points to X; /door counts its checks", async () => {
    const html = await (await fetch(BASE + "/publish")).text();
    assert(html.includes("log-only") && html.includes("never takes a payment") && html.includes("/api/p/"), "/publish doesn't say where the paid lane runs");
    assert(html.includes('href="https://x.com/levithefirst"') && !/send me/i.test(html), "/publish has no DM link, or still says send me");
    const door = await (await fetch(BASE + "/door")).text();
    assert(/All 11 checks/.test(door.replace(/<!-- -->/g, "")), "/door doesn't say 'All 11 checks'");
  });
  await check("/door: the one-click live test is there, says what it pays, and answers when pressed", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/door", { waitUntil: "networkidle" });
    const box = p.getByTestId("live-test");
    await box.getByRole("button", { name: "Run live test" }).waitFor({ timeout: 5000 });
    assert((await box.textContent())?.includes("pays 7 testnet CCD"), "doesn't say what it pays");
    if (!LIVE) {
      // No wallets locally: the run must fail plainly, not hang.
      await box.getByRole("button", { name: "Run live test" }).click();
      await p.waitForFunction(() => !document.querySelector('[data-testid="live-test"] button')?.hasAttribute("disabled"), null, { timeout: 15000 });
      assert((await box.locator('[data-status="fail"]').count()) > 0 || (await box.textContent())?.includes("set up"), "no plain failure without wallets");
    }
    await p.close();
  });
  await check("explorer links: the footer badge, a badge check result and /agents link to CCDExplorer testnet", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "See a badge with a linked Ethereum key (CIS-8)" }).click();
    await p.getByTestId("badge-line").first().waitFor({ timeout: 20000 });
    const hrefs = await p.$$eval('[data-testid="badge-line"] a', (as) => as.map((a) => (a as HTMLAnchorElement).href));
    assert(hrefs.some((h) => h.startsWith("https://ccdexplorer.io/testnet/token/12802/0/")), `no badge link: ${hrefs.join(" ")}`);
    assert(hrefs.some((h) => h === "https://ccdexplorer.io/testnet/instance/12802/0"), "no registry link");
    await p.goto(BASE + "/agents", { waitUntil: "networkidle" });
    assert((await p.content()).includes("ccdexplorer.io/testnet/instance/12802/0"), "/agents has no registry link");
    await p.close();
  });
  await check("curl snippet: on / and /door, and the command it shows really gets a 402 with x402 terms", async () => {
    for (const path of ["/", "/door"]) {
      const html = await (await fetch(BASE + path)).text();
      assert(html.includes("https://useherald.vercel.app/api/crawl/payer-binding") && html.includes("X-Agent-Badge: JyP9YVUwEXJHHMVD1FZNJ"), `${path} has no curl snippet`);
    }
    if (LIVE) {
      const r = await fetch(`${BASE}/api/crawl/payer-binding`, { headers: { "x-agent-badge": "JyP9YVUwEXJHHMVD1FZNJ" } });
      const pr = r.headers.get("payment-required");
      assert(r.status === 402 && !!pr, `live door answered ${r.status}`);
      const terms = JSON.parse(Buffer.from(pr!, "base64").toString("utf8")) as { accepts: { amount: string; asset: string; scheme: string }[] };
      assert(terms.accepts[0]?.scheme === "exact" && terms.accepts[0]?.asset === "CCD", "402 terms aren't x402 exact CCD");
    }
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
  await check("/publish renders at 390 px with no sideways scroll, and the form makes an entry without submitting", async () => {
    const p = await phone.newPage();
    const posts: string[] = [];
    p.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
    await p.goto(BASE + "/publish", { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: /Get paid by the agents/ }).waitFor({ timeout: 5000 });
    assert((await p.content()).includes("npm i herald-door"), "npm install line missing");
    await p.getByLabel("Display name").fill("My Blog");
    await p.getByLabel(/Slug prefix/).fill("my-blog");
    await p.getByLabel(/site's address/).fill("https://blog.example.com");
    await p.getByLabel(/payTo/).fill("4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6");
    await p.getByRole("button", { name: "Make my entry" }).click();
    await p.getByTestId("publish-entry").waitFor({ timeout: 3000 });
    assert(posts.length === 0, "the form sent something");
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 0, `overflow ${over}px`);
    await p.close();
  });
  await check("/go-live renders the dated plan from docs/GO-LIVE.md at 390 px", async () => {
    const p = await phone.newPage();
    await p.goto(BASE + "/go-live", { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: "Going live", level: 1 }).waitFor({ timeout: 5000 });
    const html = await p.content();
    assert(html.includes("31 Jan 2027") && html.includes("First partner slot: open"), "milestones missing");
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 0, `overflow ${over}px`);
    await p.close();
  });
  await check("/prove/<badge> renders and, with no wallet, shows the install link and the CLI fallback", async () => {
    const p = await phone.newPage();
    const consoleErrors: string[] = [];
    p.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    p.on("pageerror", (e) => consoleErrors.push(e.message));
    await p.goto(BASE + "/prove/" + BADGE, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: "Prove it" }).waitFor({ timeout: 5000 });
    assert((await p.content()).includes("nothing personal is shown"), "explanation missing");
    const clicked = Date.now();
    await p.getByRole("button", { name: /Prove with Concordium Browser Wallet/ }).click();
    // r3(9): the click path with no extension answers within 2 s, with no console errors.
    await p.getByText("I can't find the Concordium Browser Wallet in this browser.").waitFor({ timeout: 2000 });
    assert(Date.now() - clicked <= 2500, `no-wallet answer took ${Date.now() - clicked} ms`);
    assert(consoleErrors.length === 0, `console errors: ${consoleErrors.join(" | ").slice(0, 200)}`);
    assert(await p.getByRole("link", { name: "Chrome Web Store" }).isVisible(), "install link missing");
    assert((await p.content()).includes("pnpm id:attest"), "CLI fallback missing");
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 0, `overflow ${over}px`);
    await p.close();
  });
  await browser.close();
  console.log(failed ? `\n${failed} smoke check(s) failed` : "\nall smoke checks passed");
  process.exit(failed ? 1 : 0);
}
main();
