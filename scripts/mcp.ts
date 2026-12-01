/**
 * Tiny CLI for the hosted Agent Registry. Always testnet.
 *   pnpm tsx scripts/mcp.ts contract_info
 *   pnpm tsx scripts/mcp.ts check_badge id=JyP9YSCVSSoVnymrwPth6
 *   pnpm tsx scripts/mcp.ts tools            (tools/list + drift check, exits 1 on drift)
 *   pnpm tsx scripts/mcp.ts <tool> '{"json":"args"}'
 */
import { RegistryClient, driftCheck } from "../lib/registry";

async function main() {
  if (process.env.CONCORDIUM_NETWORK && process.env.CONCORDIUM_NETWORK !== "testnet") {
    console.error("Refusing: CONCORDIUM_NETWORK must be testnet.");
    process.exit(2);
  }
  const [tool, ...rest] = process.argv.slice(2);
  if (!tool) {
    console.error("usage: scripts/mcp.ts <tool|tools> [key=value ... | json]");
    process.exit(2);
  }
  const c = new RegistryClient({ mcpUrl: process.env.REGISTRY_MCP_URL || undefined, restUrl: process.env.REGISTRY_REST_URL || undefined });
  if (tool === "tools") {
    const tools = await c.listTools();
    const r = driftCheck(tools);
    console.log(`${tools.length} tools: ${tools.map((t) => t.name).join(", ")}`);
    if (!r.ok) {
      console.error("DRIFT:", JSON.stringify(r, null, 2));
      process.exit(1);
    }
    console.log("drift check OK: every tool Herald depends on is present with the expected inputs");
    return;
  }
  let args: Record<string, unknown> = {};
  if (rest.length === 1 && rest[0]!.trim().startsWith("{")) args = JSON.parse(rest[0]!);
  else for (const kv of rest) {
    const i = kv.indexOf("=");
    args[kv.slice(0, i)] = kv.slice(i + 1);
  }
  const out = await c.callTool(tool, args);
  if (tool === "contract_info" && out && typeof out === "object") {
    const o = out as { cis8004_contract: { index: number; subindex: number }; cis8_contract: { index: number; subindex: number } };
    console.log(`CIS-8004 registry <${o.cis8004_contract.index},${o.cis8004_contract.subindex}>, CIS-8 <${o.cis8_contract.index},${o.cis8_contract.subindex}>`);
  }
  console.log(typeof out === "string" ? out : JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
