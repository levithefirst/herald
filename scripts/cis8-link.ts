/**
 * Links the agent's Ethereum key to its Concordium account in the CIS-8 External Key Registry <12801,0>:
 * canonical bytes → EIP-191 signature by the Ethereum key → registerExternalKey Update tx from the agent account.
 *   CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy HERALD_AGENT_ETH_KEY_FILE=agent-llm-eth.json \
 *     pnpm cis8:link -- --export /path/agent-llm.export [--dry-run]
 * Prints: cis8 linked 0x… → <account> tx …
 */
import { args, fail, registryClient, requireTestnet, submitOrWrite } from "./_common";
import { cis8DriftCheck, ETH_NAMESPACE, KEY_TYPE, readEthKey, SCHEME } from "./_cis8";
import { loadWallet } from "../lib/wallet";

async function main() {
  requireTestnet();
  const a = args();
  if (a.export) process.env.AGENT_LLM_WALLET_EXPORT = a.export;
  const wallet = loadWallet("AGENT_LLM");
  const dry = a["dry-run"] === "true";
  const account = wallet?.address.address ?? a.sender ?? fail("pass --export <agent-llm wallet export> (or --sender with --dry-run)");
  const eth = readEthKey(true);
  const reg = registryClient();
  await cis8DriftCheck(reg);

  const canon = (await reg.callTool("build_cis8_canonical_bytes", {
    concordium_account: account,
    external_namespace: ETH_NAMESPACE,
    external_key_namespace: ETH_NAMESPACE,
    external_key_type: KEY_TYPE,
    external_public_key_hex: eth.publicKeyHex,
    proof_scheme: SCHEME,
  })) as { bytes_hex: string; byte_length: number; prefix_utf8: string };
  if (canon.prefix_utf8 !== "CIS-8/v1/canonical" || canon.bytes_hex.length !== canon.byte_length * 2) fail("unexpected canonical bytes");
  // ethereum-personal-sign = EIP-191 over the raw bytes.
  const signature = await eth.account!.signMessage({ message: { raw: `0x${canon.bytes_hex}` } });
  const b = await reg.build("build_cis8_register", {
    external_key: { namespace: ETH_NAMESPACE, key_type: KEY_TYPE, public_key_hex: eth.publicKeyHex },
    proof: { scheme: SCHEME, signature_hex: signature.slice(2) },
    metadata: [{ key: "label", value: "Herald demo crawler" }],
    sender: account,
  });
  const r = await submitOrWrite("cis8-register", "agent", b, "sign out-payloads/cis8-register.json with the agent-llm key", dry);
  if (!r) return;
  const deadline = Date.now() + 120_000;
  for (;;) {
    const o = await reg.ownerOfKey({ namespace: ETH_NAMESPACE, key_type: KEY_TYPE, public_key_hex: eth.publicKeyHex });
    if (o && o.owner === account && o.status === "Active") break;
    if (Date.now() > deadline) fail("owner_of_key didn't show the registration within 2 minutes");
    await new Promise((res) => setTimeout(res, 3000));
  }
  console.log(`cis8 linked ${eth.address} → ${account} tx ${r.txHash}`);
  console.log("Next: pnpm set-external-reference -- --token <agent-llm token id> --export <same export>");
}
main().catch(fail);
