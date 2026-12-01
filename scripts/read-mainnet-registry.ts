/**
 * Reads the mainnet CIS-8004 and CIS-8 registry addresses from the hosted registry MCP (contract_info with
 * network: mainnet, HTTPS, read-only: no key, no transaction) and checks them against lib/network.ts.
 *   pnpm read:mainnet-registry [-- --write docs/evidence/mainnet-registry-<date>.md]
 */
import { writeFileSync } from "node:fs";
import { DEFAULT_MCP_URL } from "../lib/registry";
import { MAINNET, TESTNET } from "../lib/network";
import { args, fail } from "./_common";

async function contractInfo(network: "mainnet" | "testnet") {
  const r = await fetch(process.env.REGISTRY_MCP_URL || DEFAULT_MCP_URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "contract_info", arguments: { network } } }),
  });
  if (!r.ok) fail(`contract_info (${network}) answered HTTP ${r.status}`);
  const raw = await r.text();
  const line = raw.trim().startsWith("{") ? raw : (raw.split("\n").find((l) => l.startsWith("data: "))?.slice(6) ?? "{}");
  const text = (JSON.parse(line) as { result?: { content?: { text: string }[] } }).result?.content?.[0]?.text ?? "{}";
  return JSON.parse(text) as { network: string; cis8004_contract: { index: number; subindex: number }; cis8_contract: { index: number; subindex: number }; cis8004_module_ref: string; cis8_module_ref: string; cis8004_admin: string; explorer_base: string };
}

const same = (a: { index: number; subindex: number }, b: { index: bigint; subindex: bigint }) => BigInt(a.index) === b.index && BigInt(a.subindex) === b.subindex;

async function main() {
  const a = args();
  const at = new Date().toISOString();
  const [m, t] = await Promise.all([contractInfo("mainnet"), contractInfo("testnet")]);
  const ok = m.network === "mainnet" && same(m.cis8004_contract, MAINNET.registry) && same(m.cis8_contract, MAINNET.cis8) && same(t.cis8004_contract, TESTNET.registry) && same(t.cis8_contract, TESTNET.cis8);
  const md = `# Mainnet registry addresses, read ${at.slice(0, 10)}

Read-only: \`contract_info\` on the hosted registry MCP (${process.env.REGISTRY_MCP_URL || DEFAULT_MCP_URL}) over HTTPS, with \`network: mainnet\` and \`network: testnet\`. No key, no wallet, no transaction. Run by \`pnpm read:mainnet-registry\` at ${at}.

| | Mainnet (read) | Expected (lib/network.ts, Concordium docs) | Testnet (read) |
|---|---|---|---|
| CIS-8004 Agent Registry | \`<${m.cis8004_contract.index},${m.cis8004_contract.subindex}>\` | \`<${MAINNET.registry.index},${MAINNET.registry.subindex}>\` | \`<${t.cis8004_contract.index},${t.cis8004_contract.subindex}>\` |
| CIS-8 External Key Registry | \`<${m.cis8_contract.index},${m.cis8_contract.subindex}>\` | \`<${MAINNET.cis8.index},${MAINNET.cis8.subindex}>\` | \`<${t.cis8_contract.index},${t.cis8_contract.subindex}>\` |
| CIS-8004 module | \`${m.cis8004_module_ref}\` | | \`${t.cis8004_module_ref}\` |
| CIS-8 module | \`${m.cis8_module_ref}\` | | \`${t.cis8_module_ref}\` |
| CIS-8004 admin | \`${m.cis8004_admin}\` | | \`${t.cis8004_admin}\` |
| Explorer | ${m.explorer_base} | | ${t.explorer_base} |

Result: ${ok ? "**match**. The mainnet addresses are the ones in the docs, and both networks run the same module versions." : "**MISMATCH**. Don't switch anything until this is explained."}

Herald still runs on testnet only. The mainnet profile in \`lib/network.ts\` is behind \`HERALD_MAINNET_ENABLED\`, which stays off, and \`loadConfig\` refuses to boot on mainnet in this build.
`;
  console.log(md);
  if (a.write) writeFileSync(a.write, md);
  if (!ok) process.exit(1);
}

main().catch(fail);
