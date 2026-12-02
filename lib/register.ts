/**
 * /register on the server: builds, for a wallet account, the two registry transactions that give it a badge, and the
 * Agent Cards they pin. It never signs, never holds a key and never pays anything: the visitor's own Concordium
 * Browser Wallet signs both transactions and pays the testnet fee.
 *
 *   1. register    the account registers an agent whose card (no badge yet) is hosted here
 *   2. setAgentURI the account pins a second card that names the badge the first transaction created
 *
 * Ownership is never taken from the browser: the second step reads the owner from the registry (agent_of) and
 * refuses unless it is the account asking. Nothing here touches the proof check (/api/id/*), which still demands that
 * the Concordium ID proof's credential sits on the badge owner's account.
 */
import { ContractName, EntrypointName, Parameter, serializeUpdateContractParameters } from "@concordium/web-sdk";
import type { BuilderOutput, RegistryClient } from "./registry";
import { summarize } from "./signing";
import { sha256 } from "./card";
import { badgeInCard, buildVisitorCard, cardName, DEFAULT_AGENT_NAME, isOwner, parseVisitorCardUrl, validAgentName, type CardStore } from "./visitorcards";

export class RegisterError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** The registry module's schema, which the wallet needs to turn the JSON parameters into bytes. */
export interface SchemaInfo {
  buffer: ArrayBuffer;
  /** Only for old schemas that don't carry their version. */
  version?: number;
}

/** Serializes a builder's JSON parameters with the module schema, as the wallet will. Injectable for tests. */
export type Encode = (b: BuilderOutput, schema: SchemaInfo) => string;

export const sdkEncode: Encode = (b, schema) => {
  const dot = b.receive_name.indexOf(".");
  const bytes = serializeUpdateContractParameters(ContractName.fromStringUnchecked(b.receive_name.slice(0, dot)), EntrypointName.fromStringUnchecked(b.receive_name.slice(dot + 1)), b.parameter_json, schema.buffer, schema.version as never);
  return Parameter.toHexString(bytes);
};

export interface RegisterDeps {
  registry: Pick<RegistryClient, "callTool" | "build">;
  store: CardStore;
  /** Where cards are hosted (the stable public URL), without a trailing slash. */
  base: string;
  schema: () => Promise<SchemaInfo>;
  /** Defaults to the SDK. */
  encode?: Encode;
}

export type { WalletTx, Step, Status, Finish } from "./registertypes";
import type { WalletTx, Step, Status, Finish } from "./registertypes";

const TX_ENTRYPOINT = { register: "CIS-8004.register", pin: "CIS-8004.setAgentURI" } as const;

/**
 * Turns a builder's output into a wallet transaction, after checking it. It is refused unless it is a testnet call to
 * the registry itself, on the entrypoint we asked for, from the account asking, and unless serializing the JSON
 * parameters with the module schema gives exactly the bytes the builder produced. So what the wallet signs is what the
 * builder built, and the wallet's own schema reading cannot drift from it.
 */
export function toWalletTx(b: BuilderOutput, schema: SchemaInfo, sender: string, expect: keyof typeof TX_ENTRYPOINT, encode: Encode = sdkEncode): WalletTx {
  summarize(b); // testnet only, and only the registry contracts
  if (b.receive_name !== TX_ENTRYPOINT[expect]) throw new RegisterError(502, "unexpected_entrypoint", `The registry service built a ${b.receive_name} call; I expected ${TX_ENTRYPOINT[expect]}.`);
  if (b.sender && b.sender !== sender) throw new RegisterError(502, "unexpected_sender", "The registry service built the transaction for a different account.");
  if (b.parameter_json === undefined) throw new RegisterError(502, "no_parameter_json", "The registry service didn't return readable parameters.");
  let hex: string;
  try {
    hex = encode(b, schema);
  } catch {
    throw new RegisterError(502, "schema_mismatch", "The registry's schema couldn't encode the parameters, so I won't ask the wallet to sign.");
  }
  if (hex.toLowerCase() !== b.parameter_hex.toLowerCase()) throw new RegisterError(502, "parameter_mismatch", "The wallet would encode the parameters differently from the registry service, so I won't ask it to sign.");
  return {
    contract: { index: b.contract_address.index, subindex: b.contract_address.subindex },
    receiveName: b.receive_name,
    maxEnergy: b.suggested_energy,
    parameters: b.parameter_json,
    schema: Buffer.from(schema.buffer).toString("base64"),
    ...(schema.version !== undefined ? { schemaVersion: schema.version } : {}),
  };
}

const TOKEN_ID_RE = /^\d{1,12}$/;

async function tokenBadge(d: RegisterDeps, tokenId: string): Promise<string> {
  const r = (await d.registry.callTool("token_address", { contract_index: 12802, contract_subindex: 0, token_id: tokenId })) as { token_address?: string };
  if (!r.token_address) throw new RegisterError(502, "no_badge", "The registry didn't return a badge for that token.");
  return r.token_address;
}

/** Step 1: a first card (no badge yet), hosted here, and the transaction that registers an agent with it. */
export async function prepareRegister(d: RegisterDeps, input: { owner: unknown; name?: unknown }): Promise<Step> {
  const owner = typeof input.owner === "string" ? input.owner.trim() : "";
  if (!isOwner(owner)) throw new RegisterError(400, "bad_account", "That doesn't look like a Concordium account address.");
  const name = input.name === undefined || input.name === "" ? DEFAULT_AGENT_NAME : validAgentName(input.name);
  if (!name) throw new RegisterError(400, "bad_name", "Use 2 to 40 letters, digits or spaces for the name.");
  const schema = await d.schema();
  const card = await buildVisitorCard({ registry: d.registry, store: d.store, base: d.base, owner, name, tokenId: null });
  const b = await d.registry.build("build_register", { sender: owner, agent_uri: card.url, metadata_hash_hex: card.sha256 });
  return { step: "register", badge: null, card: { url: card.url, sha256: card.sha256, name }, tx: toWalletTx(b, schema, owner, "register", d.encode) };
}

/** Where this account's badge stands: not registered, registered but its card doesn't name the badge yet, or ready. */
export async function lookup(d: RegisterDeps, owner: string): Promise<Status> {
  if (!isOwner(owner)) throw new RegisterError(400, "bad_account", "That doesn't look like a Concordium account address.");
  const r = (await d.registry.callTool("agents_by_owner", { owner_account: owner, limit: 100 })) as { agents?: { token_id: number | string; agent_uri?: string | null; metadata_hash_hex?: string | null; status?: string }[] };
  const mine = (r.agents ?? [])
    .filter((a) => a.status === "Active" && typeof a.agent_uri === "string" && parseVisitorCardUrl(a.agent_uri, d.base)?.owner === owner)
    .sort((x, y) => Number(y.token_id) - Number(x.token_id));
  for (const a of mine) {
    const p = parseVisitorCardUrl(a.agent_uri!, d.base)!;
    const body = await d.store.get(owner, p.id);
    if (!body) continue;
    // The chain must pin exactly these bytes, or the card isn't the one the registry would check.
    if (a.metadata_hash_hex && a.metadata_hash_hex.toLowerCase() !== sha256(Buffer.from(body, "utf8"))) continue;
    const tokenId = String(a.token_id);
    const badge = await tokenBadge(d, tokenId);
    return badgeInCard(body) ? { stage: "ready", tokenId, badge } : { stage: "registered", tokenId, badge };
  }
  return { stage: "none" };
}

/** Step 2: a second card that names the badge, and the transaction that pins it. Only for the badge's own owner. */
export async function finishRegister(d: RegisterDeps, input: { owner: unknown; tokenId: unknown }): Promise<Finish> {
  const owner = typeof input.owner === "string" ? input.owner.trim() : "";
  const tokenId = typeof input.tokenId === "string" || typeof input.tokenId === "number" ? String(input.tokenId) : "";
  if (!isOwner(owner)) throw new RegisterError(400, "bad_account", "That doesn't look like a Concordium account address.");
  if (!TOKEN_ID_RE.test(tokenId)) throw new RegisterError(400, "bad_token", "That isn't a token number.");
  const a = (await d.registry.callTool("agent_of", { token_id: tokenId })) as { owner_account?: string; agent_uri?: string | null; status?: string; metadata_hash_hex?: string | null; token_address?: string };
  // The owner comes from the registry, never from the browser.
  if (a.owner_account !== owner) throw new RegisterError(403, "not_owner", "That badge belongs to a different account.");
  if (a.status !== "Active") throw new RegisterError(409, "not_active", "That badge isn't active.");
  const p = typeof a.agent_uri === "string" ? parseVisitorCardUrl(a.agent_uri, d.base) : null;
  if (!p || p.owner !== owner) throw new RegisterError(400, "not_ours", "That badge wasn't registered through this page, so I can't pin a card for it.");
  const body = await d.store.get(owner, p.id);
  if (!body) throw new RegisterError(404, "card_missing", "I don't have the card this badge points to.");
  const badge = a.token_address ?? (await tokenBadge(d, tokenId));
  if (badgeInCard(body) && (!a.metadata_hash_hex || a.metadata_hash_hex.toLowerCase() === sha256(Buffer.from(body, "utf8")))) return { stage: "ready", badge, tokenId };
  const schema = await d.schema();
  const card = await buildVisitorCard({ registry: d.registry, store: d.store, base: d.base, owner, name: cardName(body) ?? DEFAULT_AGENT_NAME, tokenId });
  const b = await d.registry.build("build_set_agent_uri", { token_id: tokenId, agent_uri: card.url, metadata_hash_hex: card.sha256, sender: owner });
  return { step: "pin", badge, card: { url: card.url, sha256: card.sha256, name: card.name }, tx: toWalletTx(b, schema, owner, "pin", d.encode) };
}
