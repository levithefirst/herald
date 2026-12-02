import { describe, expect, it } from "vitest";
import { connectWallet, isTestnetChain, runRegister, type PendingStore, type RegisterWallet } from "@/lib/registerflow";
import type { Finish, Status, Step, WalletTx } from "@/lib/registertypes";
import { GET as getCard } from "@/app/api/vcards/[owner]/[id]/route";
import { cardStore } from "@/lib/visitorcards";

const OWNER = "4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn";
const TESTNET = "4221332d34e1694168c2a0c0b3fd0f27" + "ab".repeat(16);
const HASH1 = "11".repeat(32);
const HASH2 = "22".repeat(32);

const tx = (receive: string): WalletTx => ({ contract: { index: 12802, subindex: 0 }, receiveName: receive, maxEnergy: 30000, parameters: { agent_uri: { Some: [`https://useherald.vercel.app/api/vcards/${OWNER}/0123456789abcdef`] } }, schema: "c2NoZW1h" });

type Sent = { account: string; type: number; payload: Record<string, unknown>; parameters: unknown; schema: unknown };

function wallet(o: { chain?: unknown; connect?: () => Promise<unknown>; sendFails?: boolean } = {}) {
  const sent: Sent[] = [];
  let n = 0;
  const w: RegisterWallet = {
    connect: o.connect ?? (async () => OWNER),
    getMostRecentlySelectedAccount: async () => OWNER,
    getSelectedChain: async () => ("chain" in o ? o.chain : TESTNET),
    sendTransaction: async (account, type, payload, parameters, schema) => {
      if (o.sendFails) throw new Error("User rejected the request");
      sent.push({ account, type, payload: payload as Record<string, unknown>, parameters, schema });
      return n++ === 0 ? HASH1 : HASH2;
    },
  };
  return { w, sent };
}

/** The registry as /register sees it: nothing, then registered (after `lag` polls), then ready. */
function server(o: { start?: Status["stage"]; lag?: number } = {}) {
  let stage: Status["stage"] = o.start ?? "none";
  const calls: string[] = [];
  let polls = 0;
  let waiting: Status["stage"] | null = null;
  const f = (async (url: string, init?: RequestInit) => {
    const u = String(url);
    calls.push(`${init?.method ?? "GET"} ${u.split("?")[0]}`);
    if (u.startsWith("/api/register/status")) {
      if (waiting && ++polls > (o.lag ?? 0)) {
        stage = waiting;
        waiting = null;
        polls = 0;
      }
      return Response.json(stage === "none" ? { stage } : { stage, tokenId: "1600", badge: "JyP9YVUwEXJHHMVD1FZNJ" } satisfies Status);
    }
    if (u === "/api/register/prepare") {
      const step: Step = { step: "register", badge: null, card: { url: "u", sha256: "h", name: "n" }, tx: tx("CIS-8004.register") };
      return Response.json(step);
    }
    if (u === "/api/register/finish") {
      if (stage === "ready") return Response.json({ stage: "ready", badge: "JyP9YVUwEXJHHMVD1FZNJ", tokenId: "1600" } satisfies Finish);
      return Response.json({ step: "pin", badge: "JyP9YVUwEXJHHMVD1FZNJ", card: { url: "u2", sha256: "h2", name: "n" }, tx: tx("CIS-8004.setAgentURI") } satisfies Step);
    }
    throw new Error(`unexpected ${u}`);
  }) as typeof fetch;
  // After a signature the registry will show the next stage.
  return { f, calls, afterSign: () => (waiting = stage === "none" ? "registered" : "ready") };
}

function run(w: ReturnType<typeof wallet>, s: ReturnType<typeof server>, extra: Partial<Parameters<typeof runRegister>[0]> = {}) {
  const w2: RegisterWallet = { ...w.w, sendTransaction: async (...a) => { const h = await w.w.sendTransaction(...a); s.afterSign(); return h; } };
  const hashes: string[] = [];
  const lines: string[] = [];
  return runRegister({ wallet: w2, account: OWNER, name: "Night Crawler", fetch: s.f, say: (l) => lines.push(l), txSent: (h) => hashes.push(h), sleep: async () => {}, ...extra }).then((r) => ({ r, hashes, lines }));
}

describe("connecting", () => {
  it("only testnet counts", () => {
    expect(isTestnetChain(TESTNET)).toBe(true);
    expect(isTestnetChain(`ccd:4221332d34e1694168c2a0c0b3fd0f27`)).toBe(true);
    expect(isTestnetChain("0x" + TESTNET)).toBe(true);
    expect(isTestnetChain("9dd9ca4d19e9393877d2c44b70f89acb" + "00".repeat(16))).toBe(false); // mainnet genesis prefix
    expect(isTestnetChain(undefined)).toBe(false);
  });
  it("connects and returns the account", async () => {
    expect(await connectWallet(wallet().w)).toEqual({ ok: true, account: OWNER });
  });
  it("refuses a wallet on another network, a locked wallet, a declined connection and no account", async () => {
    expect(await connectWallet(wallet({ chain: "9dd9ca4d19e9393877d2c44b70f89acb" + "00".repeat(16) }).w)).toMatchObject({ ok: false, message: expect.stringContaining("testnet") });
    expect(await connectWallet(wallet({ chain: undefined }).w)).toMatchObject({ ok: false, message: expect.stringContaining("locked") });
    expect(await connectWallet(wallet({ connect: async () => Promise.reject(new Error("User rejected")) }).w)).toMatchObject({ ok: false, message: expect.stringContaining("declined") });
    const none: RegisterWallet = { connect: async () => undefined, getMostRecentlySelectedAccount: async () => undefined, sendTransaction: async () => "" };
    expect(await connectWallet(none)).toMatchObject({ ok: false });
  });
});

describe("registering", () => {
  it("signs step 1, waits for the registry, signs step 2, waits again, and returns the badge", async () => {
    const w = wallet();
    const s = server({ lag: 2 });
    const { r, hashes } = await run(w, s);
    expect(r).toEqual({ s: "ready", badge: "JyP9YVUwEXJHHMVD1FZNJ" });
    expect(hashes).toEqual([HASH1, HASH2]);
    expect(w.sent).toHaveLength(2);
    for (const x of w.sent) {
      // The visitor's own account sends a contract update (type 2) of 0 CCD to the registry <12802,0>.
      expect(x.account).toBe(OWNER);
      expect(x.type).toBe(2);
      expect(Number((x.payload.address as { index: bigint }).index)).toBe(12802);
      expect(Number((x.payload.address as { subindex: bigint }).subindex)).toBe(0);
      expect(x.schema).toEqual({ type: "module", value: "c2NoZW1h" });
    }
    expect(String(w.sent[0]!.payload.receiveName)).toBe("CIS-8004.register");
    expect(String(w.sent[1]!.payload.receiveName)).toBe("CIS-8004.setAgentURI");
    expect(w.sent[0]!.parameters).toEqual(tx("x").parameters);
    // Two prepare/finish calls to Herald, in order, and Herald is never asked to sign or pay.
    const order = s.calls.filter((c) => !c.includes("status"));
    expect(order).toEqual(["POST /api/register/prepare", "POST /api/register/finish"]);
  });

  it("resumes: a registered account only signs step 2", async () => {
    const w = wallet();
    const s = server({ start: "registered" });
    const { r } = await run(w, s);
    expect(r.s).toBe("ready");
    expect(w.sent).toHaveLength(1);
    expect(String(w.sent[0]!.payload.receiveName)).toBe("CIS-8004.setAgentURI");
    expect(s.calls).not.toContain("POST /api/register/prepare");
  });

  it("an account that is already done signs nothing", async () => {
    const w = wallet();
    const s = server({ start: "ready" });
    expect((await run(w, s)).r).toEqual({ s: "ready", badge: "JyP9YVUwEXJHHMVD1FZNJ" });
    expect(w.sent).toHaveLength(0);
  });

  it("a first transaction sent a moment ago is waited for, never registered twice", async () => {
    const w = wallet();
    const s = server({ lag: 1 });
    s.afterSign(); // the registry will show the first transaction shortly
    const store: Record<string, { txHash: string; at: number }> = { [OWNER]: { txHash: HASH1, at: 1_000 } };
    const pending: PendingStore = { get: (o) => store[o] ?? null, set: (o, p) => void (p ? (store[o] = p) : delete store[o]) };
    const { r } = await run(w, s, { pending, now: () => 2_000 });
    expect(r.s).toBe("ready");
    expect(s.calls).not.toContain("POST /api/register/prepare");
    expect(w.sent).toHaveLength(1); // only step 2
    expect(store[OWNER]).toBeUndefined(); // cleared when done
  });

  it("a stale pending note (over 10 minutes) doesn't block a fresh registration", async () => {
    const w = wallet();
    const s = server();
    const store: Record<string, { txHash: string; at: number }> = { [OWNER]: { txHash: HASH1, at: 0 } };
    const pending: PendingStore = { get: (o) => store[o] ?? null, set: (o, p) => void (p ? (store[o] = p) : delete store[o]) };
    await run(w, s, { pending, now: () => 11 * 60_000 });
    expect(s.calls).toContain("POST /api/register/prepare");
  });

  it("a declined signature is reported in plain words and nothing is left pending", async () => {
    const w = wallet({ sendFails: true });
    const s = server();
    const store: Record<string, unknown> = {};
    const pending: PendingStore = { get: () => null, set: (o, p) => void (store[o] = p) };
    const { r } = await run(w, s, { pending });
    expect(r).toEqual({ s: "error", message: expect.stringContaining("declined") });
    expect(store[OWNER]).toBeUndefined();
  });

  it("if the registry is slow it says so and keeps the note, so pressing again resumes", async () => {
    const w = wallet();
    const s = server({ lag: 1_000_000 });
    let t = 0;
    const store: Record<string, unknown> = {};
    const pending: PendingStore = { get: () => null, set: (o, p) => void (store[o] = p) };
    const { r } = await run(w, s, { pending, now: () => t, sleep: async (ms) => void (t += ms), waitMs: 9_000, pollEveryMs: 3_000 });
    expect(r).toEqual({ s: "error", message: expect.stringContaining("pick up where it left off") });
    expect(w.sent).toHaveLength(1);
    expect(store[OWNER]).toMatchObject({ txHash: HASH1 });
  });

  it("Herald's own refusal is shown as written", async () => {
    const f = (async (u: string) => (String(u).startsWith("/api/register/status") ? Response.json({ stage: "none" }) : Response.json({ message: "That doesn't look like a Concordium account address." }, { status: 400 }))) as unknown as typeof fetch;
    const { r } = await run(wallet(), { f, calls: [], afterSign: () => {} } as never);
    expect(r).toEqual({ s: "error", message: "That doesn't look like a Concordium account address." });
  });
});

describe("GET /api/vcards/<owner>/<id>", () => {
  const id = "0123456789abcdef";
  it("serves the stored bytes exactly, and 404s anything else", async () => {
    const body = JSON.stringify({ name: "Night Crawler" }, null, 2);
    await cardStore().put(OWNER, id, body);
    const res = await getCard(new Request("https://h/x"), { params: Promise.resolve({ owner: OWNER, id }) });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(body);
    expect(res.headers.get("content-type")).toContain("application/json");
    for (const p of [{ owner: OWNER, id: "ffffffffffffffff" }, { owner: "nope", id }, { owner: OWNER, id: "../etc" }]) {
      expect((await getCard(new Request("https://h/x"), { params: Promise.resolve(p) })).status).toBe(404);
    }
  });
});
