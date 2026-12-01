import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { apiLimit, limited } from "@/lib/ratelimit";
import { heraldCheckBadge, heraldQuote, heraldReceipts, heraldSubmit } from "@/lib/mcptools";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, accept, mcp-session-id, mcp-protocol-version, last-event-id",
  "access-control-expose-headers": "mcp-session-id",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
};

const text = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v, null, 2) }] });

function server() {
  const s = new McpServer({ name: "herald", version: "0.2.0" });
  s.registerTool(
    "herald_check_badge",
    { description: "Free check of a Verified by Concordium agent badge (short or CAIP-19): registry, card hash, linked key, Concordium ID proof. No payment.", inputSchema: { badge: z.string().min(8).max(200) } },
    async ({ badge }) => text(await heraldCheckBadge(badge)),
  );
  s.registerTool(
    "herald_quote",
    {
      description: "Ask a Herald door what it costs. Returns the parsed x402 402 terms: price, asset, payTo, feePayer (Herald's sponsor) and expiry. Send a badge, or you get the free tier.",
      inputSchema: { url: z.string().min(1).max(500), badge: z.string().min(8).max(200).optional() },
    },
    async ({ url, badge }) => text(await heraldQuote(url, badge)),
  );
  s.registerTool(
    "herald_submit",
    {
      description: "Knock with a signed x402 payment (PAYMENT-SIGNATURE). Returns the admitted body and receipt, or the refusal with the failing step. Herald holds no keys: sign the payment with your agentWallet.",
      inputSchema: { url: z.string().min(1).max(500), badge: z.string().min(8).max(200), payment_signature: z.string().min(10).max(20000) },
    },
    async ({ url, badge, payment_signature }) => text(await heraldSubmit(url, badge, payment_signature)),
  );
  s.registerTool(
    "herald_receipts",
    { description: "Recent door decisions: verdict, badge, reasons, tx hash and explorer link. No personal data.", inputSchema: { limit: z.number().int().min(1).max(50).default(10) } },
    async ({ limit }) => text(await heraldReceipts(limit)),
  );
  return s;
}

async function handle(req: Request): Promise<Response> {
  const lim = await apiLimit(req, "mcp");
  if (!lim.ok) return limited(lim, CORS);
  // Stateless: a fresh server and transport per request, JSON responses (no session to keep on serverless).
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server().connect(transport);
  const res = await transport.handleRequest(req);
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

export const POST = withJsonErrors(handle, "/api/mcp");
export const GET = withJsonErrors(handle, "/api/mcp");
export const DELETE = withJsonErrors(handle, "/api/mcp");
function handleOPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export const OPTIONS = withJsonErrors(handleOPTIONS, "/api/mcp");
