/**
 * Registers an agent in the CIS-8004 registry <12802,0> with the current card of --name.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx scripts/register-agent.ts --name herald [--dry-run]
 * After finalization, prints the new token_id and badge.
 */
import { readIndex } from "../lib/card";
import { args, fail, need, registryClient, requireTestnet, roleAddress, submitOrWrite } from "./_common";

async function main() {
  requireTestnet();
  const a = args();
  const name = need(a, "name", "herald | visitor-badged | visitor-revoked");
  const role = a.role ?? (name === "herald" ? "herald" : name === "agent-llm" ? "agent" : name.replace("visitor-", ""));
  const entry = readIndex()[name] ?? fail(`no card for ${name}; run scripts/build-card.ts first`);
  const v = entry.versions[String(entry.current)]!;
  const sender = roleAddress(role, a) ?? fail(`no sender: set the ${role} wallet export or pass --sender`);
  const reg = registryClient();
  const b = await reg.build("build_register", { sender, agent_uri: v.url, metadata_hash_hex: v.sha256 });
  const r = await submitOrWrite(`register-${name}`, role, b, `sign out-payloads/register-${name}.json with the ${role} key, or set its wallet export and re-run`, a["dry-run"] === "true");
  if (!r) return;
  const owned = (await reg.callTool("agents_by_owner", { owner_account: sender, limit: 100 })) as { agents?: { token_id: number; agent_uri: string }[] };
  const mine = (owned.agents ?? []).filter((x) => x.agent_uri === v.url).sort((x, y) => y.token_id - x.token_id)[0];
  if (!mine) return console.log("Registered. The indexer may lag; find the token with: pnpm tsx scripts/mcp.ts agents_by_owner owner_account=" + sender);
  const ta = (await reg.callTool("token_address", { contract_index: 12802, contract_subindex: 0, token_id: String(mine.token_id) })) as { token_address: string };
  console.log(`token_id: ${mine.token_id}`);
  console.log(`badge:    ${ta.token_address}`);
  console.log(`Next: pnpm tsx scripts/build-card.ts --name ${name} --base-url <url> --token-id ${mine.token_id}`);
}
main().catch(fail);
