/**
 * Local MCP door (stdio). Holds YOUR agent's wallet locally and pays Herald doors for it.
 * Add to any MCP client (Claude Desktop, Cursor, ...):
 *   { "mcpServers": { "herald-door": { "command": "pnpm", "args": ["--dir", "/path/to/herald", "mcp:door"],
 *     "env": { "CONCORDIUM_NETWORK": "testnet", "HERALD_AGENT_WALLET_EXPORT": "/path/agent.export", "HERALD_AGENT_BADGE": "<badge>" } } } }
 * Tools: knock_and_pay {url, max_price}, whoami. Never prints or returns key material.
 */
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { knockAndPay } from "../lib/agentpay";
import { httpTransport } from "../lib/visitor";
import { agentBadge, agentWallet } from "../lib/agentsetup";
import { RegistryClient } from "../lib/registry";
import { ethAddress } from "../lib/linkedkey";

if (process.env.CONCORDIUM_NETWORK !== "testnet") {
  console.error("Refusing: set CONCORDIUM_NETWORK=testnet.");
  process.exit(2);
}

const text = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v, null, 2) }] });
const passes = new Map<string, string>();
const s = new McpServer({ name: "herald-door", version: "0.2.0" });

s.registerTool(
  "knock_and_pay",
  {
    description: "Knock on a Herald door with your badge. If it answers 402, pay from your own wallet (fees sponsored by the door) unless the price is above max_price (CCD), then return the content and the explorer link. Reuses a pass when you have one.",
    inputSchema: { url: z.string().url(), max_price: z.number().positive().describe("Most you'll pay, in CCD") },
  },
  async ({ url, max_price }) => {
    const wallet = agentWallet();
    const badge = agentBadge();
    if (!wallet || !badge) return text({ error: "Set HERALD_AGENT_WALLET_EXPORT and HERALD_AGENT_BADGE for this MCP server." });
    const origin = new URL(url).origin;
    const r = await knockAndPay({ transport: httpTransport(url), badge, wallet, maxMicroCcd: BigInt(Math.round(max_price * 1e6)), pass: passes.get(origin) });
    if (r.pass) passes.set(origin, r.pass);
    return text({ status: r.status, paid: r.paid, via: r.via, priceCcd: r.priceMicroCcd ? Number(r.priceMicroCcd) / 1e6 : null, txHash: r.txHash, explorer: r.explorer, reasons: r.reasons, content: r.content });
  },
);

s.registerTool("whoami", { description: "This agent's badge, agentWallet and any Ethereum address it's linked to (CIS-8).", inputSchema: {} }, async () => {
  const wallet = agentWallet();
  const badge = agentBadge();
  let linked: string | null = null;
  if (badge) {
    try {
      const reg = new RegistryClient();
      const rec = (await reg.callTool("agent_by_token_address", { token_address: badge })) as { token_id?: string };
      const ref = rec.token_id ? (await reg.agentOf(rec.token_id))?.external_reference : null;
      linked = ref?.key ? ethAddress(ref.key.public_key_hex) : null;
    } catch {
      linked = null;
    }
  }
  return text({ badge: badge ?? null, agentWallet: wallet?.address.address ?? null, linkedEthereumAddress: linked });
});

await s.connect(new StdioServerTransport());
