import { readFileSync } from "node:fs";
import { AccountAddress, buildAccountSigner, parseWallet, type AccountSigner } from "@concordium/web-sdk";

export type WalletName = "FACILITATOR_SPONSOR" | "VISITOR_BADGED" | "VISITOR_REVOKED" | "VISITOR_STRANGER" | "HERALD_OWNER" | "AGENT_LLM" | "HERALD_AGENT";

export interface LoadedWallet {
  address: AccountAddress.Type;
  signer: AccountSigner;
}

/**
 * Reads a Concordium wallet export from `<NAME>_WALLET_EXPORT` (a file path) or
 * `<NAME>_WALLET_EXPORT_B64` (base64 of the file). Returns undefined when neither is set.
 * Never logs or returns key material: errors name the env var only.
 */
export function loadWallet(name: WalletName, env: Record<string, string | undefined> = process.env): LoadedWallet | undefined {
  const pathVar = `${name}_WALLET_EXPORT`;
  const b64Var = `${name}_WALLET_EXPORT_B64`;
  let raw: string | undefined;
  try {
    if (env[b64Var]) raw = Buffer.from(env[b64Var]!, "base64").toString("utf8");
    else if (env[pathVar]) raw = readFileSync(env[pathVar]!, "utf8");
  } catch {
    throw new Error(`Could not read the wallet export named by ${env[b64Var] ? b64Var : pathVar}`);
  }
  if (!raw) return undefined;
  let parsed;
  try {
    parsed = parseWallet(raw);
  } catch {
    throw new Error(`${env[b64Var] ? b64Var : pathVar} is not a valid Concordium wallet export`);
  }
  if (parsed.environment && parsed.environment !== "testnet") {
    throw new Error(`${pathVar} is a ${parsed.environment} wallet. Herald only accepts testnet keys.`);
  }
  return { address: AccountAddress.fromBase58(parsed.value.address), signer: buildAccountSigner(parsed) };
}
