/**
 * Pins the current card version of --name on chain: setAgentURI with agent_uri AND metadata_hash in one tx.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx scripts/pin-card.ts --name herald --token-id 1530 [--dry-run]
 * Then checks the badge with check_badge: must be badge_valid true with no issues.
 */
import { readIndex } from "../lib/card";
import { args, fail, need, registryClient, requireTestnet, roleAddress, submitOrWrite } from "./_common";

async function main() {
  requireTestnet();
  const a = args();
  const name = need(a, "name", "herald | visitor-badged | visitor-revoked");
  const tokenId = need(a, "token-id", "on-chain token id");
  const role = a.role ?? (name === "herald" ? "herald" : name === "agent-llm" ? "agent" : name.replace("visitor-", ""));
  const entry = readIndex()[name] ?? fail(`no card for ${name}`);
  const v = entry.versions[String(entry.current)]!;
  if (v.tokenId !== tokenId) fail(`current card v${entry.current} of ${name} was built for token ${v.tokenId}, not ${tokenId}. Rebuild with --token-id ${tokenId}.`);
  const sender = roleAddress(role, a) ?? fail(`no sender for ${role}`);
  const reg = registryClient();
  // Make sure the deployed bytes are the bytes we are about to pin.
  const res = await fetch(v.url);
  const served = new Uint8Array(await res.arrayBuffer());
  const { sha256 } = await import("../lib/card");
  if (res.status !== 200 || sha256(served) !== v.sha256) fail(`deployed ${v.url} does not serve the pinned bytes yet (HTTP ${res.status}). Deploy first.`);
  const b = await reg.build("build_set_agent_uri", { token_id: tokenId, agent_uri: v.url, metadata_hash_hex: v.sha256, sender });
  const r = await submitOrWrite(`pin-${name}-v${entry.current}`, role, b, `sign out-payloads/pin-${name}-v${entry.current}.json with the ${role} key`, a["dry-run"] === "true");
  if (!r) return;
  const ta = (await reg.callTool("token_address", { contract_index: 12802, contract_subindex: 0, token_id: tokenId })) as { token_address: string };
  const cb = await reg.checkBadge(ta.token_address);
  console.log(`check_badge ${ta.token_address}: badge_valid=${cb.badge_valid}, issues=${cb.issues.length}`);
  if (!cb.badge_valid || cb.issues.length) {
    console.log(JSON.stringify(cb.issues, null, 2));
    process.exit(1);
  }
}
main().catch(fail);
