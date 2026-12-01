/**
 * Sets the agent's payment wallet (agentWallet). Two authorisations:
 * the new wallet's key signs the 162-byte canonical message, the owner signs the tx.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx scripts/set-agent-wallet.ts --role badged --token-id 1531 --wallet-role badged
 * Not needed when the wallet is the owner account: register sets agentWallet = owner by default.
 */
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseWallet } from "@concordium/web-sdk";
import { args, fail, need, registryClient, requireTestnet, roleAddress, ROLES, submitOrWrite } from "./_common";

/** Raw ed25519 over the canonical bytes (no signMessage prefix), with key 0 of credential 0. */
function signCanonical(walletRole: string, messageHex: string): string {
  const name = ROLES[walletRole] ?? fail(`unknown --wallet-role ${walletRole}`);
  const b64 = process.env[`${name}_WALLET_EXPORT_B64`];
  const p = process.env[`${name}_WALLET_EXPORT`];
  const raw = b64 ? Buffer.from(b64, "base64").toString("utf8") : p ? readFileSync(p, "utf8") : null;
  if (!raw) fail(`no key for ${walletRole}`);
  const w = parseWallet(raw);
  const seed = w.value.accountKeys.keys[0]?.keys[0]?.signKey ?? fail("wallet export has no key 0/0");
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(seed, "hex")]), format: "der", type: "pkcs8" });
  return sign(null, Buffer.from(messageHex, "hex"), key).toString("hex");
}

async function main() {
  requireTestnet();
  const a = args();
  const role = need(a, "role", "owner role: herald | badged | revoked");
  const tokenId = need(a, "token-id", "token id");
  const walletRole = a["wallet-role"] ?? role;
  const owner = roleAddress(role, a) ?? fail("no owner address");
  const newWallet = a.wallet ?? roleAddress(walletRole, {}) ?? fail("no wallet address");
  const deadline = Date.now() + 10 * 60_000;
  const reg = registryClient();
  const canon = (await reg.callTool("set_agent_wallet_canonical_bytes", { token_id: tokenId, new_wallet: newWallet, deadline_unix_ms: deadline })) as Record<string, unknown>;
  const hex = String(canon.canonical_bytes_hex ?? canon.bytes_hex ?? canon.hex ?? "");
  if (!/^[0-9a-f]{324}$/i.test(hex)) fail(`unexpected canonical bytes response keys: ${Object.keys(canon).join(", ")}`);
  const sig = signCanonical(walletRole, hex);
  const b = await reg.build("build_set_agent_wallet", { token_id: tokenId, new_wallet: newWallet, deadline_unix_ms: deadline, signature_hex: sig, sender: owner });
  await submitOrWrite(`set-wallet-${tokenId}`, role, b, "sign with the owner key before the deadline (10 min)", a["dry-run"] === "true");
}
main().catch(fail);
