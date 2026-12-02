import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { finishRegister, lookup, prepareRegister, RegisterError, toWalletTx, type RegisterDeps } from "@/lib/register";
import { badgeInCard, isOwner, MemoryCardStore, parseVisitorCardUrl, validAgentName, visitorCardUrl } from "@/lib/visitorcards";
import type { BuilderOutput } from "@/lib/registry";

const BASE = "https://useherald.vercel.app";
const OWNER = "4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn";
const STRANGER = "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8";
const CHAIN = "ccd:4221332d34e1694168c2a0c0b3fd0f27";
const SCHEMA = { buffer: new Uint8Array([1, 2, 3]).buffer };
const hex = (s: string) => createHash("sha256").update(s).digest("hex");

/** A registry stand-in with the real tools' shapes. `chain` is the registry state the tests arrange. */
function fake(opts: { encodeAs?: (b: BuilderOutput) => string; builder?: (tool: string, args: Record<string, unknown>) => Partial<BuilderOutput> } = {}) {
  const calls: { tool: string; args: Record<string, unknown> }[] = [];
  const chain: { agents: { token_id: number; owner_account: string; agent_uri: string; metadata_hash_hex: string; status: string; token_address: string }[] } = { agents: [] };
  const registry = {
    async callTool(tool: string, args: Record<string, unknown> = {}) {
      calls.push({ tool, args });
      if (tool === "build_agent_card") {
        const tokenAddress = args.token_id ? `${CHAIN}/cis-2:JyP9YVUwEXJHHMVD1FZNJ` : null;
        const card = {
          name: args.name,
          description: args.description,
          url: BASE,
          version: args.version,
          capabilities: { extensions: [{ uri: "https://docs.concordium.com/a2a-extensions/concordium-badge/v1", required: false, params: { tokenAddress, owner: { account: `${CHAIN}:${args.owner_account}` } } }] },
        };
        const json = JSON.stringify(card);
        return { network: "testnet", agent_card_json: json, metadata_hash_hex: hex(json), token_address: tokenAddress, agent_uri: args.agent_uri };
      }
      if (tool === "agents_by_owner") return { agents: chain.agents.filter((a) => a.owner_account === args.owner_account) };
      if (tool === "agent_of") {
        const a = chain.agents.find((x) => String(x.token_id) === String(args.token_id));
        if (!a) throw new Error("no such token");
        return a;
      }
      if (tool === "token_address") return { token_address: "JyP9YVUwEXJHHMVD1FZNJ" };
      throw new Error(`unexpected tool ${tool}`);
    },
    async build(tool: string, args: Record<string, unknown>) {
      calls.push({ tool, args });
      const receive = tool === "build_register" ? "CIS-8004.register" : "CIS-8004.setAgentURI";
      const base = { network: "testnet", contract_address: { index: 12802, subindex: 0 }, receive_name: receive, parameter_json: { agent_uri: { Some: [args.agent_uri] } }, parameter_hex: "aabb", suggested_energy: 30000, sender: args.sender as string };
      return { ...base, ...(opts.builder?.(tool, args) ?? {}) } as BuilderOutput;
    },
  };
  const deps: RegisterDeps = { registry: registry as unknown as RegisterDeps["registry"], store: new MemoryCardStore(), base: BASE, schema: async () => SCHEMA, encode: opts.encodeAs ? (b) => opts.encodeAs!(b) : () => "aabb" };
  return { deps, calls, chain };
}

const idOf = (url: string) => parseVisitorCardUrl(url, BASE)!.id;

it("the test accounts are valid addresses", () => {
  expect(isOwner(OWNER) && isOwner(STRANGER)).toBe(true);
});

describe("prepareRegister (step 1)", () => {
  it("hosts a first card without a badge and builds the register call for that exact card and account", async () => {
    const { deps, calls } = fake();
    const r = await prepareRegister(deps, { owner: OWNER, name: "Night Crawler" });
    expect(r.step).toBe("register");
    expect(r.card.url).toMatch(new RegExp(`^${BASE}/api/vcards/${OWNER}/[0-9a-f]{16}$`));
    const body = (await deps.store.get(OWNER, idOf(r.card.url)))!;
    // The pinned hash is of the stored bytes, and the card has no badge yet.
    expect(r.card.sha256).toBe(createHash("sha256").update(body, "utf8").digest("hex"));
    expect(badgeInCard(body)).toBeNull();
    expect(JSON.parse(body).registrations).toEqual([]);
    expect(JSON.parse(body).name).toBe("Night Crawler");
    const b = calls.find((c) => c.tool === "build_register")!;
    expect(b.args).toMatchObject({ sender: OWNER, agent_uri: r.card.url, metadata_hash_hex: r.card.sha256 });
    expect(r.tx).toMatchObject({ contract: { index: 12802, subindex: 0 }, receiveName: "CIS-8004.register", maxEnergy: 30000, schema: Buffer.from(SCHEMA.buffer).toString("base64") });
  });

  it("uses the default name when none is given, and refuses a bad account or name", async () => {
    const { deps } = fake();
    const r = await prepareRegister(deps, { owner: OWNER });
    expect(JSON.parse((await deps.store.get(OWNER, idOf(r.card.url)))!).name).toBe("My Herald agent");
    await expect(prepareRegister(deps, { owner: "not-an-account" })).rejects.toMatchObject({ status: 400, code: "bad_account" });
    await expect(prepareRegister(deps, { owner: OWNER, name: "<script>" })).rejects.toMatchObject({ status: 400, code: "bad_name" });
    await expect(prepareRegister(deps, { owner: OWNER, name: "x" })).rejects.toMatchObject({ code: "bad_name" });
  });

  it("each call makes a new card id, so an earlier registered card can never be overwritten", async () => {
    const { deps } = fake();
    const a = await prepareRegister(deps, { owner: OWNER, name: "First" });
    const b = await prepareRegister(deps, { owner: OWNER, name: "Second" });
    expect(a.card.url).not.toBe(b.card.url);
    expect(JSON.parse((await deps.store.get(OWNER, idOf(a.card.url)))!).name).toBe("First");
  });
});

describe("what the wallet is asked to sign is checked first", () => {
  const good = { network: "testnet", contract_address: { index: 12802, subindex: 0 }, receive_name: "CIS-8004.register", parameter_json: { a: 1 }, parameter_hex: "aabb", suggested_energy: 30000, sender: OWNER } as BuilderOutput;
  const enc = () => "aabb";
  it("passes when the schema reproduces the builder's bytes", () => {
    expect(toWalletTx(good, SCHEMA, OWNER, "register", enc).parameters).toEqual({ a: 1 });
  });
  it("refuses when the wallet would encode different bytes", () => {
    expect(() => toWalletTx(good, SCHEMA, OWNER, "register", () => "ccdd")).toThrowError(expect.objectContaining({ code: "parameter_mismatch" }));
  });
  it("refuses when the schema can't encode at all", () => {
    expect(() => toWalletTx(good, SCHEMA, OWNER, "register", () => { throw new Error("bad"); })).toThrowError(expect.objectContaining({ code: "schema_mismatch" }));
  });
  it("refuses another network, another contract, another entrypoint, another sender, or missing JSON", () => {
    expect(() => toWalletTx({ ...good, network: "mainnet" }, SCHEMA, OWNER, "register", enc)).toThrow();
    expect(() => toWalletTx({ ...good, contract_address: { index: 1, subindex: 0 } }, SCHEMA, OWNER, "register", enc)).toThrow();
    expect(() => toWalletTx({ ...good, receive_name: "CIS-8004.revoke" }, SCHEMA, OWNER, "register", enc)).toThrowError(expect.objectContaining({ code: "unexpected_entrypoint" }));
    expect(() => toWalletTx({ ...good, sender: STRANGER }, SCHEMA, OWNER, "register", enc)).toThrowError(expect.objectContaining({ code: "unexpected_sender" }));
    expect(() => toWalletTx({ ...good, parameter_json: undefined }, SCHEMA, OWNER, "register", enc)).toThrowError(expect.objectContaining({ code: "no_parameter_json" }));
  });
  it("prepareRegister surfaces that refusal instead of handing back a transaction", async () => {
    const { deps } = fake({ encodeAs: () => "ffff" });
    await expect(prepareRegister(deps, { owner: OWNER })).rejects.toBeInstanceOf(RegisterError);
  });
});

describe("lookup", () => {
  async function registered(f: ReturnType<typeof fake>, tokenId = 1600) {
    const s = await prepareRegister(f.deps, { owner: OWNER, name: "Night Crawler" });
    f.chain.agents.push({ token_id: tokenId, owner_account: OWNER, agent_uri: s.card.url, metadata_hash_hex: s.card.sha256, status: "Active", token_address: "JyP9YVUwEXJHHMVD1FZNJ" });
    return s;
  }
  it("none when the account has no agent from this page", async () => {
    const f = fake();
    f.chain.agents.push({ token_id: 1, owner_account: OWNER, agent_uri: "https://elsewhere.example/card.json", metadata_hash_hex: "00", status: "Active", token_address: "x" });
    expect(await lookup(f.deps, OWNER)).toEqual({ stage: "none" });
  });
  it("registered once step 1 shows on chain, ready once the pinned card names the badge", async () => {
    const f = fake();
    await registered(f);
    expect(await lookup(f.deps, OWNER)).toMatchObject({ stage: "registered", tokenId: "1600", badge: "JyP9YVUwEXJHHMVD1FZNJ" });
    const fin = await finishRegister(f.deps, { owner: OWNER, tokenId: "1600" });
    if (!("step" in fin)) throw new Error("expected a pin step");
    f.chain.agents[0]!.agent_uri = fin.card.url;
    f.chain.agents[0]!.metadata_hash_hex = fin.card.sha256;
    expect(await lookup(f.deps, OWNER)).toMatchObject({ stage: "ready", tokenId: "1600" });
  });
  it("ignores a card whose bytes the chain doesn't pin, inactive agents and other accounts' cards", async () => {
    const f = fake();
    const s = await registered(f);
    f.chain.agents[0]!.metadata_hash_hex = "00".repeat(32);
    expect((await lookup(f.deps, OWNER)).stage).toBe("none");
    f.chain.agents[0]!.metadata_hash_hex = s.card.sha256;
    f.chain.agents[0]!.status = "Revoked";
    expect((await lookup(f.deps, OWNER)).stage).toBe("none");
    expect((await lookup(f.deps, STRANGER)).stage).toBe("none");
    await expect(lookup(f.deps, "nope")).rejects.toMatchObject({ code: "bad_account" });
  });
});

describe("finishRegister (step 2)", () => {
  async function setup() {
    const f = fake();
    const s = await prepareRegister(f.deps, { owner: OWNER, name: "Night Crawler" });
    f.chain.agents.push({ token_id: 1600, owner_account: OWNER, agent_uri: s.card.url, metadata_hash_hex: s.card.sha256, status: "Active", token_address: "JyP9YVUwEXJHHMVD1FZNJ" });
    return f;
  }
  it("builds a second card that names the badge, and the call that pins it, for the owner", async () => {
    const f = await setup();
    const r = await finishRegister(f.deps, { owner: OWNER, tokenId: "1600" });
    if (!("step" in r)) throw new Error("expected a pin step");
    expect(r.step).toBe("pin");
    expect(r.badge).toBe("JyP9YVUwEXJHHMVD1FZNJ");
    const body = (await f.deps.store.get(OWNER, idOf(r.card.url)))!;
    expect(badgeInCard(body)).toBe("JyP9YVUwEXJHHMVD1FZNJ");
    expect(JSON.parse(body).name).toBe("Night Crawler");
    expect(JSON.parse(body).registrations).toEqual([{ agentId: 1600, agentRegistry: "ccd:4221332d34e1694168c2a0c0b3fd0f27:12802.0" }]);
    expect(f.calls.find((c) => c.tool === "build_set_agent_uri")!.args).toMatchObject({ token_id: "1600", agent_uri: r.card.url, metadata_hash_hex: r.card.sha256, sender: OWNER });
    expect(r.tx.receiveName).toBe("CIS-8004.setAgentURI");
  });
  it("refuses unless the registry says the account asking is the badge's owner", async () => {
    const f = await setup();
    await expect(finishRegister(f.deps, { owner: STRANGER, tokenId: "1600" })).rejects.toMatchObject({ status: 403, code: "not_owner" });
    expect(f.calls.some((c) => c.tool === "build_set_agent_uri")).toBe(false);
  });
  it("refuses a badge that wasn't registered through this page, an inactive badge and a bad token", async () => {
    const f = await setup();
    f.chain.agents.push({ token_id: 7, owner_account: OWNER, agent_uri: "https://elsewhere.example/c.json", metadata_hash_hex: "00", status: "Active", token_address: "x" });
    await expect(finishRegister(f.deps, { owner: OWNER, tokenId: "7" })).rejects.toMatchObject({ code: "not_ours" });
    f.chain.agents[0]!.status = "Revoked";
    await expect(finishRegister(f.deps, { owner: OWNER, tokenId: "1600" })).rejects.toMatchObject({ code: "not_active" });
    await expect(finishRegister(f.deps, { owner: OWNER, tokenId: "../1" })).rejects.toMatchObject({ code: "bad_token" });
  });
  it("when the pinned card already names the badge it signs nothing more", async () => {
    const f = await setup();
    const r = await finishRegister(f.deps, { owner: OWNER, tokenId: "1600" });
    if (!("step" in r)) throw new Error("expected a pin step");
    f.chain.agents[0]!.agent_uri = r.card.url;
    f.chain.agents[0]!.metadata_hash_hex = r.card.sha256;
    expect(await finishRegister(f.deps, { owner: OWNER, tokenId: "1600" })).toEqual({ stage: "ready", badge: "JyP9YVUwEXJHHMVD1FZNJ", tokenId: "1600" });
  });
});

describe("card storage and names", () => {
  it("a stored card is never overwritten", async () => {
    const s = new MemoryCardStore();
    expect(await s.put(OWNER, "0123456789abcdef", "one")).toBe(true);
    expect(await s.put(OWNER, "0123456789abcdef", "two")).toBe(false);
    expect(await s.get(OWNER, "0123456789abcdef")).toBe("one");
  });
  it("card URLs round-trip and foreign ones are rejected", () => {
    const u = visitorCardUrl(BASE, OWNER, "0123456789abcdef");
    expect(parseVisitorCardUrl(u, BASE)).toEqual({ owner: OWNER, id: "0123456789abcdef" });
    expect(parseVisitorCardUrl(`${u}/x`, BASE)).toBeNull();
    expect(parseVisitorCardUrl("https://evil.example/api/vcards/x/y", BASE)).toBeNull();
    expect(parseVisitorCardUrl(`${BASE}/api/vcards/${OWNER}/short`, BASE)).toBeNull();
  });
  it("names: 2 to 40 letters, digits, spaces and . , ' _ -, nothing else", () => {
    expect(validAgentName("  Night   Crawler ")).toBe("Night Crawler");
    expect(validAgentName("Åsa's bot-2")).toBe("Åsa's bot-2");
    for (const bad of ["", "x", "a".repeat(41), "<b>", "hi\nthere", "semi;colon", 5, null]) expect(validAgentName(bad)).toBeNull();
  });
});
