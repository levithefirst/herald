/** Shared helpers for the signing scripts. Never prints key material. */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { RegistryClient, type BuilderOutput } from "../lib/registry";
import { loadWallet, type WalletName } from "../lib/wallet";
import { summarize, signAndSend, viaWalletProxy } from "../lib/signing";

export function requireTestnet() {
  if (process.env.CONCORDIUM_NETWORK !== "testnet") {
    console.error("Refusing to run: set CONCORDIUM_NETWORK=testnet. Herald scripts never touch mainnet.");
    process.exit(2);
  }
}

export function args(): Record<string, string> {
  const out: Record<string, string> = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const k = a[i]!;
    if (!k.startsWith("--")) continue;
    const next = a[i + 1];
    if (next === undefined || next.startsWith("--")) out[k.slice(2)] = "true";
    else {
      out[k.slice(2)] = next;
      i++;
    }
  }
  return out;
}

export function need(a: Record<string, string>, key: string, hint: string): string {
  const v = a[key];
  if (!v) {
    console.error(`missing --${key} (${hint})`);
    process.exit(2);
  }
  return v;
}

export const ROLES: Record<string, WalletName> = {
  herald: "HERALD_OWNER",
  badged: "VISITOR_BADGED",
  revoked: "VISITOR_REVOKED",
  stranger: "VISITOR_STRANGER",
  sponsor: "FACILITATOR_SPONSOR",
  agent: "AGENT_LLM",
};

export function registryClient() {
  return new RegistryClient({ mcpUrl: process.env.REGISTRY_MCP_URL || undefined, restUrl: process.env.REGISTRY_REST_URL || undefined });
}

/** Address for a role: from the wallet if present, else from --sender / *_ADDRESS env. Public data only. */
export function roleAddress(role: string, a: Record<string, string>): string | undefined {
  const w = loadWallet(ROLES[role] ?? "HERALD_OWNER");
  return w?.address.address ?? a.sender ?? process.env[`${(ROLES[role] ?? "HERALD_OWNER")}_ADDRESS`];
}

/**
 * Signs and submits the builder output when the role's key is present.
 * Otherwise writes out-payloads/<name>.json (gitignored) and prints the next command. Exit 0 either way.
 */
export async function submitOrWrite(name: string, role: string, b: BuilderOutput, nextCommand: string, dryRun: boolean, opts: { exitOnReject?: boolean } = {}) {
  const s = summarize(b);
  console.log(`Transaction: ${s.receiveName} on ${s.contract} (testnet), max energy ${s.maxEnergy}, parameter ${s.parameterBytes} bytes, sender ${s.sender ?? "?"}`);
  const walletName = ROLES[role];
  const wallet = walletName ? loadWallet(walletName) : undefined;
  if (dryRun || !wallet) {
    mkdirSync("out-payloads", { recursive: true });
    const file = path.join("out-payloads", `${name}.json`);
    writeFileSync(file, JSON.stringify({ summary: s, builder: b, next: nextCommand }, null, 2));
    console.log(dryRun ? `DRY RUN: nothing signed.` : `No key for role "${role}" (${walletName}_WALLET_EXPORT[_B64] not set).`);
    console.log(`Sign-ready payload written to ${file}.`);
    console.log(`Next: ${nextCommand}`);
    return null;
  }
  const { grpc } = await import("../lib/chain");
  const r = await signAndSend(b, wallet, viaWalletProxy() ? undefined : grpc());
  console.log(`${r.outcome === "success" ? "FINALIZED" : "REJECTED"} tx ${r.txHash}`);
  console.log(`  CCDExplorer: ${r.explorerUrl}`);
  console.log(`  CCDScan:     ${r.ccdscanUrl}`);
  if (r.rejectReason) console.log(`  reject reason: ${r.rejectReason}`);
  // Callers that expect some rejections (repin:all on a revoked token) handle the outcome themselves.
  if (r.outcome !== "success" && opts.exitOnReject !== false) process.exit(1);
  return r;
}

export function fail(e: unknown): never {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
}
