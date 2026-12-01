/**
 * Moves every agent's card to a stable base URL and re-pins it on chain (setAgentURI with the new hash).
 *   CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy \
 *     pnpm repin:all -- --base https://useherald.vercel.app [--check-against http://localhost:3100] [--agent-llm-token <id>] [--send]
 *
 * Dry run (default): builds the new card versions on the base (or reuses ones already built for it), checks the served
 * bytes hash (on --check-against if given, else on the base), builds each setAgentURI payload and prints the plan.
 * --send: same, then signs and submits each update (keys from the role wallet exports) and checks every live badge.
 * Revoked tokens: still planned; if the contract refuses an update for a revoked token, that's recorded, not fatal.
 */
import { readIndex, sha256 } from "../lib/card";
import { args, fail, need, registryClient, requireTestnet, submitOrWrite } from "./_common";
import { buildCardVersion } from "./build-card";

const AGENTS: { name: string; role: string; token: (a: Record<string, string>) => string | null }[] = [
  { name: "herald", role: "herald", token: () => "1525" },
  { name: "visitor-badged", role: "badged", token: () => "1524" },
  { name: "visitor-revoked", role: "revoked", token: () => "1523" },
  { name: "agent-llm", role: "agent", token: (a) => a["agent-llm-token"] ?? process.env.AGENT_LLM_TOKEN_ID ?? null },
];

async function main() {
  requireTestnet();
  const a = args();
  const base = need(a, "base", "stable base URL, e.g. https://useherald.vercel.app").replace(/\/$/, "");
  if (/levithefirst\.xyz|heraldxyz/.test(base)) fail("use https://useherald.vercel.app, not that domain");
  const checkAgainst = a["check-against"]?.replace(/\/$/, "");
  const send = a.send === "true";
  const reg = registryClient();
  const plan: string[] = [];
  let failures = 0;

  for (const ag of AGENTS) {
    const token = ag.token(a);
    if (!token) {
      plan.push(`${ag.name}: not registered yet (pass --agent-llm-token after pnpm register-agent). Card on the base: ${readIndex()[ag.name]?.versions[String(readIndex()[ag.name]?.current)]?.url ?? "none"}`);
      continue;
    }
    const rec = await reg.agentOf(token);
    if (!rec) {
      plan.push(`${ag.name}: token ${token} not found on chain, skipped`);
      continue;
    }
    const active = rec.status === "Active";
    // Reuse a card already built for this base and token, so dry run then --send pin the same bytes.
    const idx = readIndex()[ag.name];
    const existing = idx ? Object.entries(idx.versions).find(([, v]) => v.url.startsWith(`${base}/cards/`) && v.tokenId === token) : undefined;
    const card = existing
      ? { version: Number(existing[0]), url: existing[1].url, sha256: existing[1].sha256, file: existing[1].file }
      : await buildCardVersion({ name: ag.name, baseUrl: base, owner: rec.owner_account, tokenId: token, wallet: rec.agent_wallet ?? null });

    const probe = checkAgainst ? card.url.replace(base, checkAgainst) : card.url;
    let served = "unreachable";
    try {
      const r = await fetch(probe);
      served = r.status === 200 ? sha256(new Uint8Array(await r.arrayBuffer())) : `HTTP ${r.status}`;
    } catch {
      served = "unreachable";
    }
    const bytesOk = served === card.sha256;
    const b = await reg.build("build_set_agent_uri", { token_id: token, agent_uri: card.url, metadata_hash_hex: card.sha256, sender: rec.owner_account });
    plan.push(
      `${ag.name} (token ${token}${active ? "" : ", REVOKED"}): setAgentURI → ${card.url}\n    hash ${card.sha256}\n    served at ${probe}: ${bytesOk ? "bytes match" : `MISMATCH (${served.slice(0, 16)})`}\n    payload ${b.receive_name} on <${b.contract_address.index},${b.contract_address.subindex}>, ${b.parameter_hex.length / 2} bytes, sender ${rec.owner_account}`,
    );
    if (!send) continue;
    if (!bytesOk) {
      failures++;
      console.error(`${ag.name}: deployed bytes don't match yet. Deploy first, then re-run with --send.`);
      continue;
    }
    try {
      const r = await submitOrWrite(`repin-${ag.name}-v${card.version}`, ag.role, b, `sign with the ${ag.role} key`, false, { exitOnReject: false });
      if (!r) failures++;
      else if (r.outcome !== "success") {
        // e.g. -7202 for a revoked token: the chain refused it, which is the expected answer, so record it and go on.
        if (!active) console.log(`${ag.name}: the contract refused the update for a revoked token (tx ${r.txHash}, ${r.rejectReason?.slice(0, 120) ?? "rejected"}). Recorded, not fatal.`);
        else {
          failures++;
          console.error(`${ag.name}: update rejected (tx ${r.txHash}, ${r.rejectReason?.slice(0, 120) ?? "rejected"})`);
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!active) console.log(`${ag.name}: the contract refused the update for a revoked token (${msg.slice(0, 120)}). Recorded, not fatal.`);
      else {
        failures++;
        console.error(`${ag.name}: ${msg}`);
      }
    }
  }

  console.log(`${send ? "REPIN" : "DRY RUN"} against ${base}:`);
  for (const p of plan) console.log(`- ${p}`);
  if (send) {
    for (const ag of AGENTS) {
      const token = ag.token(a);
      if (!token) continue;
      const ta = (await reg.callTool("token_address", { contract_index: 12802, contract_subindex: 0, token_id: token })) as { token_address: string };
      const cb = await reg.checkBadge(ta.token_address);
      console.log(`check_badge ${ta.token_address} (${ag.name}): badge_valid=${cb.badge_valid}, issues=${cb.issues.length}${cb.on_chain?.status === "Revoked" ? " (revoked)" : ""}`);
    }
  }
  process.exit(failures ? 1 : 0);
}
main().catch(fail);
