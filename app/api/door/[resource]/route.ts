import { NextResponse } from "next/server";
import { knock } from "@/lib/door";
import { doorDeps } from "@/lib/door-deps";
import { config } from "@/lib/config";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * The door. Send X-Agent-Badge (or X-Agent-Card). Without PAYMENT-SIGNATURE you get 403 (refused) or 402 (pay).
 * With a valid payment signed by the badge's agentWallet you get 200 and the resource.
 */
async function handleGET(req: Request, ctx: { params: Promise<{ resource: string }> }) {
  config(); // refuses to boot off testnet
  const lim = await apiLimit(req, "door");
  if (!lim.ok) return limited(lim, { "access-control-allow-origin": "*" });
  const { resource } = await ctx.params;
  const h = (k: string) => req.headers.get(k) ?? undefined;
  const r = await knock(
    {
      resource,
      url: req.url,
      source: "api",
      headers: {
        "x-agent-badge": h("x-agent-badge"),
        "x-agent-card": h("x-agent-card"),
        "payment-signature": h("payment-signature"),
        "x-payment": h("x-payment"),
      },
    },
    doorDeps(),
  );
  return NextResponse.json(r.body, {
    status: r.status,
    headers: { ...r.headers, "access-control-allow-origin": "*", "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE" },
  });
}

function handleOPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "X-Agent-Badge, X-Agent-Card, PAYMENT-SIGNATURE, X-PAYMENT",
      "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE",
    },
  });
}

export const GET = withJsonErrors(handleGET, "/api/door/[resource]");

export const OPTIONS = withJsonErrors(handleOPTIONS, "/api/door/[resource]");
