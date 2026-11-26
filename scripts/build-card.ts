/**
 * Builds an Agent Card version and writes public/cards/<name>-v<N>.json (verbatim bytes) + sha256.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx scripts/build-card.ts --name herald --role herald \
 *     --base-url https://herald-xxx.vercel.app [--token-id 1530] [--wallet <addr>]
 * Pass 1 (no --token-id): the badge has tokenAddress null. Pass 2 (with --token-id): the real badge.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { AgentCardBuildSchema } from "../lib/registry";
import { CARDS_DIR, cardBytes, composeCard, readIndex, sha256 } from "../lib/card";
import { args, fail, need, registryClient, requireTestnet, roleAddress } from "./_common";

const PROFILES: Record<string, { title: string; description: string; skills: { id: string; name: string; description: string; tags: string[] }[]; x402: boolean }> = {
  herald: {
    title: "Herald",
    description:
      "Herald is the doorman for AI agents. It checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is.",
    skills: [
      { id: "check-badge", name: "Check a badge", description: "Free check of a Verified by Concordium badge: registry, card hash, revocation, Identity Provider.", tags: ["concordium", "cis-8004", "badge"] },
      { id: "door", name: "Paid door", description: "x402 exact payment in CCD, bound to the badge's agentWallet, settled with a sponsored transaction.", tags: ["x402", "payments"] },
    ],
    x402: true,
  },
  "visitor-badged": {
    title: "Herald demo visitor (badged)",
    description: "A demo agent with a registered badge and its own agentWallet. It knocks on Herald's door and pays 1 testnet CCD.",
    skills: [{ id: "knock", name: "Knock", description: "Requests today's headline from Herald.", tags: ["demo"] }],
    x402: true,
  },
  "visitor-revoked": {
    title: "Herald demo visitor (revoked)",
    description: "A demo agent whose owner revoked it. Herald should refuse it.",
    skills: [{ id: "knock", name: "Knock", description: "Requests today's headline from Herald.", tags: ["demo"] }],
    x402: true,
  },
};

async function main() {
  requireTestnet();
  const a = args();
  const name = need(a, "name", "herald | visitor-badged | visitor-revoked");
  const profile = PROFILES[name] ?? fail(`unknown --name ${name}`);
  const role = a.role ?? (name === "herald" ? "herald" : name.replace("visitor-", ""));
  const baseUrl = need(a, "base-url", "public Herald URL, e.g. https://herald-xxx.vercel.app").replace(/\/$/, "");
  const owner = roleAddress(role, a) ?? fail(`no owner address: set the ${role} wallet export, or pass --sender <address>`);
  const tokenId = a["token-id"] ?? null;
  const idx = readIndex();
  const prev = idx[name]?.current ?? 0;
  const version = Number(a.version ?? prev + 1);
  const file = `${name}-v${version}.json`;
  const cardUrl = `${baseUrl}/cards/${file}`;

  const built = AgentCardBuildSchema.parse(
    await registryClient().callTool("build_agent_card", {
      name: profile.title,
      description: profile.description,
      agent_uri: cardUrl,
      owner_account: owner,
      agent_wallet: a.wallet ?? null,
      token_id: tokenId,
      version: `1.0.${version}`,
      skills: profile.skills,
      provider: { organization: "levithefirst", url: baseUrl },
    }),
  );
  const card = composeCard(built.agent_card_json, {
    cardUrl,
    serviceUrl: name === "herald" ? `${baseUrl}/api/door/headline` : baseUrl,
    tokenId,
    x402: profile.x402,
    providerOrg: "levithefirst",
    providerUrl: baseUrl,
  });
  const bytes = cardBytes(card);
  const hash = sha256(bytes);
  writeFileSync(path.join(CARDS_DIR, file), bytes);
  idx[name] = { current: version, versions: { ...(idx[name]?.versions ?? {}), [String(version)]: { file, sha256: hash, url: cardUrl, tokenId } } };
  writeFileSync(path.join(CARDS_DIR, "index.json"), JSON.stringify(idx, null, 2) + "\n");
  console.log(`Wrote public/cards/${file} (${bytes.byteLength} bytes)`);
  console.log(`agent_uri:         ${cardUrl}`);
  console.log(`metadata_hash_hex: ${hash}`);
  console.log(tokenId ? `Next: deploy, then pnpm tsx scripts/pin-card.ts --name ${name} --token-id ${tokenId}` : `Next: deploy, then pnpm tsx scripts/register-agent.ts --name ${name}`);
}

main().catch(fail);
