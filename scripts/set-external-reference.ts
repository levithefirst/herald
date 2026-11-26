/**
 * Points the agent's CIS-8004 record at its CIS-8 key (kind Cis8, registry <12801,0>), so Herald's
 * "Linked key" step can show "Also runs as 0x… on Ethereum".
 *   CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy HERALD_AGENT_ETH_KEY_FILE=agent-llm-eth.json \
 *     pnpm set-external-reference -- --token <id> --export /path/agent-llm.export [--dry-run]
 * Only the public key is read from the key file.
 */
import { args, fail, need, registryClient, requireTestnet, submitOrWrite } from "./_common";
import { cis8DriftCheck, ETH_NAMESPACE, KEY_TYPE, readEthKey } from "./_cis8";
import { loadWallet } from "../lib/wallet";

async function main() {
  requireTestnet();
  const a = args();
  if (a.export) process.env.AGENT_LLM_WALLET_EXPORT = a.export;
  const token = need(a, "token", "the agent's CIS-8004 token id");
  const owner = loadWallet("AGENT_LLM")?.address.address ?? a.sender ?? fail("pass --export (the token owner's wallet export)");
  const eth = readEthKey(false);
  const reg = registryClient();
  await cis8DriftCheck(reg);
  const link = await reg.ownerOfKey({ namespace: ETH_NAMESPACE, key_type: KEY_TYPE, public_key_hex: eth.publicKeyHex });
  if (!link || link.status !== "Active" || link.owner !== owner) fail("run pnpm cis8:link first: the key isn't registered to this account yet");
  const b = await reg.build("build_set_external_reference", {
    token_id: token,
    external_reference: { contract_address: { index: 12801, subindex: 0 }, kind: "Cis8", key: { namespace: ETH_NAMESPACE, key_type: KEY_TYPE, public_key_hex: eth.publicKeyHex } },
    sender: owner,
  });
  const r = await submitOrWrite(`set-external-reference-${token}`, "agent", b, "sign with the token owner's key", a["dry-run"] === "true");
  if (!r) return;
  const rec = await reg.agentOf(token);
  console.log(`external_reference set on token ${token}: ${rec?.external_reference?.kind ?? "?"} ${eth.address}`);
}
main().catch(fail);
