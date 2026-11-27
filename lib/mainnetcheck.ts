/**
 * A mainnet check that moves no money: the free part of the door (registry lookup, revocation, card hash, linked
 * key) against the mainnet Agent Registry, through the hosted MCP over HTTPS with network: mainnet. It never imports
 * the door, x402, a wallet or the facilitator, so it can't quote, sign or settle. Log-only by construction.
 * The Concordium ID step is not run on mainnet (Herald's attestations are testnet ones), and it says so.
 */
import { defaultCardFetcher, publicVerdict, runFreeChecks, type BadgeDeps } from "./badge";
import { RegistryClient } from "./registry";
import { MAINNET } from "./network";
import type { IdentitySource } from "./identity";

export type CheckNetwork = "testnet" | "mainnet";

/** HERALD_CHECK_NETWORK: unset or "testnet" means testnet; only "mainnet" switches the free check (never the door). */
export function checkNetwork(env: Record<string, string | undefined> = process.env): CheckNetwork {
  return (env.HERALD_CHECK_NETWORK ?? "").trim().toLowerCase() === "mainnet" ? "mainnet" : "testnet";
}

export const MAINNET_PERSON_SKIP = "Not checked on mainnet: Herald's Concordium ID proofs are on testnet, so this read-only check stops before the person step.";

const noPerson: IdentitySource = { lookup: async () => ({ status: "skip", reason: MAINNET_PERSON_SKIP }) };

export function mainnetDeps(over: Partial<BadgeDeps> = {}): BadgeDeps {
  return {
    registry: new RegistryClient({ network: "mainnet", mcpUrl: process.env.REGISTRY_MCP_URL || undefined, restUrl: process.env.REGISTRY_REST_URL || undefined }),
    identity: noPerson,
    fetchCard: defaultCardFetcher,
    trusted: [MAINNET.registry],
    chain: MAINNET.chain,
    ...over,
  };
}

/** Steps 1 to 6 on mainnet, log-only. The result says what the door would have done; nothing is quoted or paid. */
export async function mainnetFreeCheck(badge: string, over: Partial<BadgeDeps> = {}) {
  const v = await runFreeChecks({ badge, source: "query" }, mainnetDeps(over));
  return { network: "mainnet" as const, logOnly: true as const, would: v.passed ? "fast" : "refuse", ...publicVerdict(v) };
}
