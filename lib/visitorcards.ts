/**
 * Agent Cards for badges registered through /register. The registry pins a SHA-256 of the card's raw bytes on chain,
 * so a card must be served byte for byte, forever. Each card is therefore stored exactly as built (insert only, never
 * updated) under a random id, and /api/vcards/<owner>/<id> serves those bytes unchanged. A card for a new version
 * gets a new id, so nobody can overwrite the card another account has already pinned.
 */
import { randomBytes } from "node:crypto";
import { AgentCardBuildSchema, type RegistryClient } from "./registry";
import { cardBytes, composeCard, sha256 } from "./card";
import { ACCOUNT_RE } from "./explorer";
import { once, sql } from "./db";

export interface CardStore {
  readonly persisted: boolean;
  /** Stores the card if (owner, id) is new. Returns false, changing nothing, if it already exists. */
  put(owner: string, id: string, body: string): Promise<boolean>;
  get(owner: string, id: string): Promise<string | null>;
}

export class MemoryCardStore implements CardStore {
  readonly persisted = false;
  private rows = new Map<string, string>();
  async put(owner: string, id: string, body: string) {
    const k = `${owner}/${id}`;
    if (this.rows.has(k)) return false;
    this.rows.set(k, body);
    return true;
  }
  async get(owner: string, id: string) {
    return this.rows.get(`${owner}/${id}`) ?? null;
  }
}

class NeonCardStore implements CardStore {
  readonly persisted = true;
  private async q() {
    const s = (await sql())!;
    await once("visitor_cards", async () => {
      await s`CREATE TABLE IF NOT EXISTS visitor_cards (owner text NOT NULL, id text NOT NULL, body text NOT NULL, sha256 text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (owner, id))`;
    });
    return s;
  }
  async put(owner: string, id: string, body: string) {
    const s = await this.q();
    const rows = await s`INSERT INTO visitor_cards (owner, id, body, sha256) VALUES (${owner}, ${id}, ${body}, ${sha256(Buffer.from(body, "utf8"))}) ON CONFLICT DO NOTHING RETURNING id`;
    return rows.length > 0;
  }
  async get(owner: string, id: string) {
    const s = await this.q();
    const rows = await s`SELECT body FROM visitor_cards WHERE owner = ${owner} AND id = ${id}`;
    return rows[0] ? String(rows[0].body) : null;
  }
}

let shared: CardStore | undefined;
export function cardStore(): CardStore {
  shared ??= process.env.DATABASE_URL ? new NeonCardStore() : new MemoryCardStore();
  return shared;
}

export const CARD_ID_RE = /^[0-9a-f]{16}$/;
export const isOwner = (s: string) => ACCOUNT_RE.test(s);
export const newCardId = () => randomBytes(8).toString("hex");

export function visitorCardUrl(base: string, owner: string, id: string): string {
  return `${base.replace(/\/$/, "")}/api/vcards/${owner}/${id}`;
}

/** {owner, id} if `uri` is one of this deployment's visitor card URLs, else null. */
export function parseVisitorCardUrl(uri: string, base: string): { owner: string; id: string } | null {
  const prefix = `${base.replace(/\/$/, "")}/api/vcards/`;
  if (!uri.startsWith(prefix)) return null;
  const [owner, id, ...rest] = uri.slice(prefix.length).split("/");
  if (rest.length || !owner || !id || !isOwner(owner) || !CARD_ID_RE.test(id)) return null;
  return { owner, id };
}

export { DEFAULT_AGENT_NAME } from "./registertypes";
import { DEFAULT_AGENT_NAME } from "./registertypes";

/** The name on the card: 2 to 40 letters, digits, spaces and . , ' _ -. Anything else is refused, not cleaned. */
export function validAgentName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (/[\r\n\t\u0000-\u001f]/.test(raw)) return null;
  const n = raw.trim().replace(/ +/g, " ");
  return n.length >= 2 && n.length <= 40 && /^[\p{L}\p{N} .,'_-]+$/u.test(n) ? n : null;
}

export interface BuiltCard {
  id: string;
  url: string;
  body: string;
  sha256: string;
  name: string;
  tokenId: string | null;
}

type CardRegistry = Pick<RegistryClient, "callTool">;

/**
 * Builds a card with the registry's own build_agent_card, adds Herald's usual ERC-8004 fields (lib/card.ts) and
 * stores it. tokenId null is the first card (the badge doesn't exist yet); with a token id it is the card that names
 * the real badge. The agent's payment wallet is left unset, so the registry uses the owner's own account.
 */
export async function buildVisitorCard(d: { registry: CardRegistry; store: CardStore; base: string; owner: string; name: string; tokenId: string | null; id?: string }): Promise<BuiltCard> {
  if (!isOwner(d.owner)) throw new Error("not an account address");
  const base = d.base.replace(/\/$/, "");
  const id = d.id ?? newCardId();
  const url = visitorCardUrl(base, d.owner, id);
  const built = AgentCardBuildSchema.parse(
    await d.registry.callTool("build_agent_card", {
      name: d.name,
      description: "An AI agent registered on Concordium testnet through Herald.",
      agent_uri: url,
      owner_account: d.owner,
      agent_wallet: null,
      token_id: d.tokenId,
      version: d.tokenId ? "1.0.2" : "1.0.1",
      skills: [{ id: "knock", name: "Knock", description: "Asks a Herald door for a page.", tags: ["herald"] }],
      provider: { organization: "Registered through Herald", url: base },
    }),
  );
  const card = composeCard(built.agent_card_json, { cardUrl: url, serviceUrl: base, tokenId: d.tokenId, x402: false, providerOrg: "Registered through Herald", providerUrl: base });
  const bytes = cardBytes(card);
  const body = bytes.toString("utf8");
  if (!(await d.store.put(d.owner, id, body))) throw new Error("card id already used");
  return { id, url, body, sha256: sha256(bytes), name: d.name, tokenId: d.tokenId };
}

/** The badge a stored card names (its tokenAddress, short form), or null for a first-pass card. */
export function badgeInCard(body: string): string | null {
  try {
    const c = JSON.parse(body) as { capabilities?: { extensions?: { uri?: string; params?: { tokenAddress?: string | null } }[] } };
    const ta = c.capabilities?.extensions?.find((e) => e.params && "tokenAddress" in e.params)?.params?.tokenAddress;
    return typeof ta === "string" && ta ? ta.replace(/^ccd:[0-9a-f]{32}\/cis-2:/, "") : null;
  } catch {
    return null;
  }
}

export function cardName(body: string): string | null {
  try {
    const n = (JSON.parse(body) as { name?: unknown }).name;
    return typeof n === "string" ? n : null;
  } catch {
    return null;
  }
}
