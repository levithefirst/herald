/**
 * Revokes an agent (status=Revoked, agentWallet reset). Used for the "revoked" demo visitor.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx scripts/revoke-agent.ts --role revoked --token-id 1532 [--dry-run]
 */
import { args, fail, need, registryClient, requireTestnet, roleAddress, submitOrWrite } from "./_common";

async function main() {
  requireTestnet();
  const a = args();
  const role = need(a, "role", "owner role: revoked | badged | herald");
  const tokenId = need(a, "token-id", "token id");
  const sender = roleAddress(role, a) ?? fail("no sender");
  const b = await registryClient().build("build_revoke", { token_id: tokenId, sender, reason: a.reason ?? "Herald demo: revoked visitor" });
  const r = await submitOrWrite(`revoke-${tokenId}`, role, b, `sign out-payloads/revoke-${tokenId}.json with the ${role} key`, a["dry-run"] === "true");
  if (r) console.log("Next: pnpm tsx scripts/mcp.ts check_badge id=<badge>  (expect status Revoked)");
}
main().catch(fail);
