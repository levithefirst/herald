/**
 * Agent Card composition. One JSON document that is both an ERC-8004 registration file
 * and an A2A v1.0 Agent Card. The Concordium badge lives in capabilities.extensions[],
 * never at the top level. Bytes are written once per version and never edited in place.
 */
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { BADGE_EXTENSION_URI, TESTNET_CHAIN } from "./config";

// Traced explicitly via outputFileTracingIncludes in next.config.ts.
export const CARDS_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "public", "cards");
/** Where cards are hosted: HERALD_CARDS_BASE_URL, else HERALD_PUBLIC_URL. Cards are served byte for byte from public/cards on any host. */
export function cardsBaseUrl(env: Record<string, string | undefined> = process.env): string | null {
  const b = env.HERALD_CARDS_BASE_URL || env.HERALD_PUBLIC_URL;
  return b ? b.replace(/\/$/, "") : null;
}

export const ERC8004_TYPE = "https://eips.ethereum.org/EIPS/eip-8004#registration-v1";

export interface ComposeOptions {
  /** URL where THIS version of the card is hosted (the versioned /cards/<name>-v<N>.json URL). */
  cardUrl: string;
  /** Base URL of the service the agent offers (A2A endpoint). */
  serviceUrl: string;
  tokenId: string | null;
  x402: boolean;
  providerOrg: string;
  providerUrl: string;
  /** Extra ERC-8004 services, e.g. the MCP door or an Ethereum address. */
  extraServices?: Record<string, unknown>[];
}

type Card = Record<string, unknown> & { capabilities?: { extensions?: { uri: string }[] } };

/** Takes the registry's build_agent_card / build_agent_badge JSON and adds the ERC-8004 fields. */
export function composeCard(registryCardJson: string, o: ComposeOptions): Card {
  const base = JSON.parse(registryCardJson) as Card;
  const exts = base.capabilities?.extensions ?? [];
  if (!exts.some((e) => e.uri === BADGE_EXTENSION_URI)) throw new Error("registry card has no Concordium badge extension");
  // Strip any legacy top-level badge block.
  delete (base as Record<string, unknown>).concordium;
  const card: Card = {
    type: ERC8004_TYPE,
    ...base,
    url: o.serviceUrl,
    provider: { organization: o.providerOrg, url: o.providerUrl },
    supportedInterfaces: [{ url: o.serviceUrl, protocolBinding: "JSONRPC", protocolVersion: "1.0" }],
    services: [
      { name: "web", endpoint: o.providerUrl },
      { name: "A2A", endpoint: o.cardUrl, version: "1.0" },
      ...(o.extraServices ?? []),
    ],
    x402Support: o.x402,
    active: true,
    registrations: o.tokenId !== null ? [{ agentId: Number(o.tokenId), agentRegistry: `${TESTNET_CHAIN}:12802.0` }] : [],
  };
  return card;
}

/** Canonical bytes: 2-space JSON, no trailing newline. What is hashed is exactly what is served. */
export function cardBytes(card: unknown): Buffer {
  return Buffer.from(JSON.stringify(card, null, 2), "utf8");
}

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export interface CardIndex {
  [name: string]: { current: number; versions: Record<string, { file: string; sha256: string; url: string; tokenId: string | null }> };
}

export function readIndex(dir = CARDS_DIR): CardIndex {
  const p = path.join(/* turbopackIgnore: true */ dir, "index.json");
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as CardIndex) : {};
}

/** Verbatim bytes of the current card for `name`, or null. */
export function currentCardBytes(name: string, dir = CARDS_DIR): { bytes: Buffer; sha256: string; file: string } | null {
  const idx = readIndex(dir)[name];
  if (!idx) return null;
  const v = idx.versions[String(idx.current)];
  if (!v) return null;
  const bytes = readFileSync(path.join(/* turbopackIgnore: true */ dir, v.file));
  return { bytes, sha256: sha256(bytes), file: v.file };
}
