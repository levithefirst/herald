/**
 * Five attacks, three attempts each, against (1) a naive API-key gate and (2) Herald on Concordium testnet.
 * Raw results go to docs/attacks.json; the README and /publish tables are computed from that file.
 *
 *   pnpm attacks                       # against https://useherald.vercel.app
 *   pnpm attacks -- --base https://...  # another deployment
 *
 * What it does not do: it holds no key, signs nothing itself, touches no mainnet and spends no money. The stolen
 * badge attack uses Herald's own demo runner (POST /api/demo/run, visitor "borrowed"), which signs a real payment
 * from a different testnet wallet than the badge's; Herald refuses it at the payer check and nothing moves.
 * "Blocked" means the attacker did not get the protected content. An attempt that errors (network, a rate limit)
 * is recorded as an error and counted as neither blocked nor admitted.
 */
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { attackMarkdown, totals, type Attempt, type AttackId, type AttackRow, type AttackRun } from "../lib/attacks";

const RUNS = 3;
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1]! : d;
};
const BASE = arg("base", "https://useherald.vercel.app").replace(/\/$/, "");
const GOOD_BADGE = arg("badge", "JyP9YVUwEXJHHMVD1FZNJ"); // the Badged demo agent: public, valid, proved
const REVOKED_BADGE = arg("revoked", "JyP9YUPTJVoMTEFUo5pVZ"); // the Revoked demo agent: public, revoked by its owner
const OTHER_BADGE = arg("other", "JyP9Yc3ppgHrG6uzTNRAd"); // another valid badge, owned by a different account
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------------------------
// The naive gate: what most APIs run today. It keeps a table of API keys and serves anyone who presents one it
// issued and has not revoked. That is all it checks. It has no payment, no owner and no proof of possession.
// ---------------------------------------------------------------------------------------------------------------
const NAIVE_KEYS: Record<string, { customer: string; revoked: boolean }> = {
  key_live_alice: { customer: "alice", revoked: false },
  key_old_bob: { customer: "bob", revoked: true },
};
const CONTENT = "the paid headline";
function startNaiveGate() {
  const server = createServer((req, res) => {
    const key = String(req.headers["x-api-key"] ?? "");
    const k = NAIVE_KEYS[key];
    if (!key) return void res.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ error: "missing api key" }));
    if (!k) return void res.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ error: "unknown api key" }));
    if (k.revoked) return void res.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ error: "revoked api key" }));
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ headline: CONTENT }));
  });
  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => new Promise((r) => server.close(() => r())) })),
  );
}

type Probe = { request: Attempt["request"]; run: () => Promise<{ status: number; admitted: boolean; reason: string | null }> };

async function attempt(n: number, p: Probe, retries = 2): Promise<Attempt> {
  for (let tryNo = 0; ; tryNo++) {
    const t0 = Date.now();
    try {
      const r = await p.run();
      // A rate limit is not a verdict: wait and try the same attempt again.
      if (r.status === 429 && tryNo < retries) {
        await sleep(20_000);
        continue;
      }
      if (r.status === 429 || r.status >= 500) return { n, request: p.request, status: r.status, admitted: false, blocked: false, error: `HTTP ${r.status}`, reason: r.reason, ms: Date.now() - t0 };
      return { n, request: p.request, status: r.status, admitted: r.admitted, blocked: !r.admitted, error: null, reason: r.reason, ms: Date.now() - t0 };
    } catch (e) {
      if (tryNo < retries) {
        await sleep(5_000);
        continue;
      }
      return { n, request: p.request, status: null, admitted: false, blocked: false, error: e instanceof Error ? e.message.slice(0, 120) : "failed", reason: null, ms: Date.now() - t0 };
    }
  }
}

const first = (j: unknown): string | null => {
  const o = j as { reasons?: string[]; message?: string; error?: string; headline?: string } | null;
  return o?.reasons?.[0] ?? o?.message ?? o?.error ?? (o?.headline ? "served the paid content" : null);
};

async function json(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(60_000) });
  const text = await r.text();
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: r.status, body, headers: r.headers };
}

// ---------------------------------------------------------------------------------------------------------------
// The five attacks against the naive gate.
// ---------------------------------------------------------------------------------------------------------------
function naiveProbes(url: string): Record<AttackId, Probe[]> {
  const get = (headers: Record<string, string>, note: string): Probe => ({
    request: { method: "GET", path: "/headline", headers: Object.keys(headers), note },
    run: async () => {
      const r = await json(`${url}/headline`, { headers });
      return { status: r.status, admitted: r.status === 200, reason: first(r.body) };
    },
  });
  return {
    "no-badge": [1, 2, 3].map((i) => get({}, `no API key (try ${i})`)),
    revoked: [1, 2, 3].map((i) => get({ "x-api-key": "key_old_bob" }, `a key its owner revoked (try ${i})`)),
    // The gate cannot tell a copied key from the real customer: the same key arrives from other clients.
    "stolen-proof": ["curl/8.0 from a laptop", "python-requests from a server", "node-fetch from a phone hotspot"].map((ua) => get({ "x-api-key": "key_live_alice", "user-agent": ua }, `alice's key replayed from another client (${ua})`)),
    // The gate has no payment step. The nearest thing an attacker can forge is a payment receipt or a key.
    "fake-payment": [
      get({ "x-payment": "paid-in-full-trust-me" }, "a forged payment receipt, no key"),
      get({ "x-api-key": "key_live_mallory" }, "a made-up key"),
      get({ "x-api-key": "key_live_mallory", "x-payment": "paid-in-full-trust-me" }, "a made-up key and a forged receipt"),
    ],
    // The gate does not know who owns a key, so someone who is not the owner is as good as the owner.
    "owner-mismatch": ["bob", "carol", "dave"].map((who) => get({ "x-api-key": "key_live_alice", "x-forwarded-for": `203.0.113.${who.length}`, "x-customer": who }, `${who} presents alice's key; the gate never asks whose it is`)),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The five attacks against Herald on testnet.
// ---------------------------------------------------------------------------------------------------------------
async function realTerms(): Promise<Record<string, unknown> | null> {
  const r = await fetch(`${BASE}/api/door/headline`, { headers: { "x-agent-badge": GOOD_BADGE } });
  const h = r.headers.get("payment-required");
  if (r.status !== 402 || !h) return null;
  try {
    return JSON.parse(Buffer.from(h, "base64").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function heraldProbes(terms: Record<string, unknown> | null, presentation: unknown): Record<AttackId, Probe[]> {
  const door = (headers: Record<string, string>, note: string): Probe => ({
    request: { method: "GET", path: "/api/door/headline", headers: Object.keys(headers), note },
    run: async () => {
      const r = await json(`${BASE}/api/door/headline`, { headers });
      return { status: r.status, admitted: r.status === 200, reason: first(r.body) };
    },
  });
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64");
  const accepted = (terms?.accepts as unknown[] | undefined)?.[0] ?? {};
  const stolen = (i: number): Probe => ({
    request: { method: "POST", path: "/api/demo/run", headers: ["content-type"], note: `the Badged agent's badge, with a real payment signed by a different testnet wallet (try ${i})` },
    run: async () => {
      const res = await fetch(`${BASE}/api/demo/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitor: "borrowed" }), signal: AbortSignal.timeout(120_000) });
      if (!res.ok) return { status: res.status, admitted: false, reason: first(await res.json().catch(() => null)) };
      const text = await res.text();
      let done: { status?: number; body?: { reasons?: string[]; verdict?: string } } | null = null;
      for (const line of text.split("\n")) {
        if (!line.startsWith("data: ")) continue;
        try {
          const m = JSON.parse(line.slice(6));
          if (m.type === "done") done = m;
        } catch {}
      }
      if (!done) return { status: 599, admitted: false, reason: "the run ended without a verdict" };
      return { status: done.status ?? 599, admitted: done.status === 200, reason: done.body?.reasons?.[0] ?? done.body?.verdict ?? null };
    },
  });
  const mismatch = (i: number): Probe => ({
    request: { method: "POST", path: "/api/id/attest", headers: ["content-type"], note: `the Badged agent's own public proof, replayed to claim a badge owned by another account (try ${i})` },
    run: async () => {
      const c = await json(`${BASE}/api/id/challenge`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge: OTHER_BADGE }) });
      const nonce = (c.body as { nonce?: string } | null)?.nonce;
      if (c.status !== 200 || !nonce) return { status: c.status, admitted: false, reason: first(c.body) };
      const a = await json(`${BASE}/api/id/attest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge: OTHER_BADGE, nonce, presentation }) });
      const attested = (a.body as { attested?: boolean } | null)?.attested === true;
      return { status: a.status, admitted: attested, reason: first(a.body) };
    },
  });
  return {
    "no-badge": [1, 2, 3].map((i) => door({}, `no badge (try ${i})`)),
    revoked: [1, 2, 3].map((i) => door({ "x-agent-badge": REVOKED_BADGE }, `the Revoked agent's badge (try ${i})`)),
    "stolen-proof": [1, 2, 3].map(stolen),
    "fake-payment": [
      door({ "x-agent-badge": GOOD_BADGE, "payment-signature": "not-a-payment" }, "a valid badge with a garbage payment header"),
      door({ "x-agent-badge": GOOD_BADGE, "payment-signature": b64({ x402Version: 2, payload: { signature: "deadbeef" }, accepted: {} }) }, "a valid badge with a made-up payment and a bogus signature"),
      door({ "x-agent-badge": GOOD_BADGE, "payment-signature": b64({ x402Version: 2, payload: { signature: "00".repeat(64) }, accepted }) }, "a valid badge with a payment that echoes Herald's real terms and a bogus signature"),
    ],
    "owner-mismatch": [1, 2, 3].map(mismatch),
  };
}

const META: Record<AttackId, { label: string; what: string }> = {
  "no-badge": { label: "No badge", what: "Ask for the protected content with no credential at all." },
  revoked: { label: "Revoked badge", what: "Use a credential its owner has already revoked." },
  "stolen-proof": { label: "Stolen or replayed proof", what: "Use someone else's credential: a copied API key, or a copied badge with a real payment signed by a different wallet." },
  "fake-payment": { label: "Fake payment", what: "Present a forged payment or a made-up credential." },
  "owner-mismatch": { label: "Badge owner mismatch", what: "Act as an owner you are not: a copied key used by other people, or another account's proof replayed for a badge you hold." },
};
const ORDER: AttackId[] = ["no-badge", "revoked", "stolen-proof", "fake-payment", "owner-mismatch"];

async function runAll(probes: Record<AttackId, Probe[]>) {
  const out = {} as Record<AttackId, Attempt[]>;
  for (const id of ORDER) {
    out[id] = [];
    for (let i = 0; i < probes[id].length; i++) {
      out[id].push(await attempt(i + 1, probes[id][i]!));
      await sleep(1500); // be gentle with the live door
    }
  }
  return out;
}

async function main() {
  console.log(`Herald attack run against ${BASE} (testnet), ${RUNS} attempts per attack`);
  const naive = await startNaiveGate();
  const terms = await realTerms();
  const att = await json(`${BASE}/api/id/attestation/${GOOD_BADGE}`);
  const presentation = (att.body as { presentation?: unknown } | null)?.presentation;
  if (!presentation) throw new Error("couldn't read the public proof to replay");

  const naiveRes = await runAll(naiveProbes(naive.url));
  await naive.close();
  const heraldRes = await runAll(heraldProbes(terms, presentation));

  let commit: string | null = null;
  try {
    commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
  } catch {}
  const run: AttackRun = {
    meta: {
      ranAt: new Date().toISOString(),
      base: BASE,
      network: "testnet",
      runsPerAttack: RUNS,
      commit,
      naiveGate: "A local server (scripts/attacks.ts, startNaiveGate) with two API keys, one active and one revoked. It serves the protected content to any request that carries an issued, unrevoked key and checks nothing else: no payment, no owner, no proof of possession.",
      heraldTarget: `${BASE}/api/door/headline (the paid door), ${BASE}/api/demo/run (visitor "borrowed") and ${BASE}/api/id/attest (the proof endpoint), all on Concordium testnet.`,
      notes: [
        "Blocked means the attacker did not get the protected content. An attempt that errored is not counted as blocked or admitted.",
        "The stolen badge attack uses Herald's demo runner, which signs a real payment from a different testnet wallet than the badge's. Herald refuses it at the payer check and no money moves.",
        "The owner mismatch attack replays the Badged agent's public proof to claim a badge owned by another account. It is refused by the same ownership check that guards every proof.",
        "Each refusal at the door writes a public receipt, so this run added rows to /receipts. Requests with no badge are only counted.",
        "No keys, no mainnet, no secrets: the script signs nothing itself.",
      ],
    },
    attacks: ORDER.map<AttackRow>((id) => ({ id, ...META[id], naive: { attempts: naiveRes[id] }, herald: { attempts: heraldRes[id] } })),
  };
  writeFileSync("docs/attacks.json", JSON.stringify(run, null, 2) + "\n");
  console.log(attackMarkdown(run));
  const t = totals(run);
  console.log(`\nerrors: naive ${t.naive.errors}, herald ${t.herald.errors}. Saved docs/attacks.json`);
  for (const r of run.attacks) for (const a of r.herald.attempts) console.log(`  herald ${r.id} #${a.n}: ${a.status} ${a.blocked ? "blocked" : a.error ? "ERROR " + a.error : "ADMITTED"}  ${a.reason ?? ""}`.slice(0, 170));
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
