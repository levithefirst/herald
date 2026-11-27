/**
 * Read-only mainnet badge check (no key, no wallet, no transaction, no money). Runs the free part of the door
 * against the mainnet Agent Registry through the hosted MCP, and writes docs/evidence/mainnet-check-<date>.md.
 *
 *   pnpm check:mainnet-badge [<badge>] [-- --write docs/evidence/mainnet-check-<date>.md]
 *
 * Herald has no mainnet badge of its own. Without a badge argument the script records the registry's state
 * (contract, agent count) and says so plainly; it never invents a badge.
 */
import { writeFileSync } from "node:fs";
import { RegistryClient } from "../lib/registry";
import { mainnetFreeCheck } from "../lib/mainnetcheck";
import { MAINNET } from "../lib/network";
import { fail } from "./_common";

async function main() {
  const argv = process.argv.slice(2).filter((a) => a !== "--");
  const wi = argv.indexOf("--write");
  const write = wi >= 0 ? argv[wi + 1] : undefined;
  const badge = argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--write");
  const at = new Date().toISOString();
  const reg = new RegistryClient({ network: "mainnet" });
  const info = (await reg.callTool("contract_info")) as { network: string; cis8004_contract: { index: number; subindex: number } };
  const list = (await reg.callTool("list_agents", { limit: 1 })) as { total?: number };
  const lines = [
    `# Mainnet badge check (log-only), ${at.slice(0, 10)}`,
    "",
    `Read-only, through the hosted registry MCP with \`network: mainnet\` over HTTPS, at ${at}. No key, no wallet, no transaction, no money. Run by \`pnpm check:mainnet-badge\`.`,
    "",
    `- Registry: \`<${info.cis8004_contract.index},${info.cis8004_contract.subindex}>\` on ${info.network} (expected \`<${MAINNET.registry.index},${MAINNET.registry.subindex}>\`)`,
    `- Agents registered on mainnet: ${list.total ?? "not reported"}`,
    "",
  ];
  if (!badge) {
    lines.push("Herald has no mainnet badge of its own, and none was given, so no badge was checked. The registry above answered, which is the part of the door that runs on mainnet in log-only mode.");
  } else {
    const r = await mainnetFreeCheck(badge);
    lines.push(`## Badge \`${badge}\``, "", `Would: **${r.would}** (log-only: nothing was quoted, signed or settled).`, "", "| Step | Result | Detail |", "|---|---|---|");
    for (const c of r.checks) lines.push(`| ${c.step}. ${c.label} | ${c.status} | ${(c.detail ?? "").replace(/\|/g, "/")} |`);
    if (r.reasons.length) lines.push("", `Reasons: ${r.reasons.join(" ")}`);
  }
  const md = lines.join("\n") + "\n";
  console.log(md);
  if (write) writeFileSync(write, md);
}

main().catch(fail);
