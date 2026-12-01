import { parseBadge } from "@/lib/badge";
import { localKnock } from "@/lib/localdoor";
import { quoteFrom } from "@/lib/mcptools";
import { apiLimit, limited } from "@/lib/ratelimit";
import { pricing } from "@/lib/pricing";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Bring your own badge: runs the free steps live, then shows the real 402 the Dispatch's door returns for it,
 * with the pass terms and how to pay it from your own wallet. Herald never signs anything for you.
 */
async function handleGET(req: Request) {
  const lim = await apiLimit(req, "door");
  if (!lim.ok) return limited(lim);
  const badge = new URL(req.url).searchParams.get("badge")?.trim() ?? "";
  if (!badge) return Response.json({ error: "missing_badge", message: "Paste a badge first." }, { status: 400 });
  let short: string;
  try {
    short = parseBadge(badge).short;
  } catch {
    return Response.json({ error: "bad_badge", message: "That isn't a valid badge: use the short Base58 form or CAIP-19 ccd:<chain>/cis-2:<short>." }, { status: 400 });
  }
  const path = "/api/crawl/payer-binding";
  const r = await localKnock(path, { "x-agent-badge": short }, { source: "byo" });
  const quote = quoteFrom(r);
  const base = (process.env.HERALD_PUBLIC_URL || new URL(req.url).origin).replace(/\/$/, "");
  const p = pricing();
  return Response.json(
    {
      badge: short,
      status: r.status,
      verdict: r.status === 402 ? "payment_required" : r.status === 200 ? "admitted" : "refused",
      reasons: (r.body.reasons as string[] | undefined) ?? [],
      checks: r.body.checks ?? [],
      quote: quote.quoted ? quote : null,
      passTerms: `${p.display} buys a ${p.pass.minutes}-minute pass for up to ${p.pass.maxUses} articles.`,
      howToPay: {
        curl: `curl -i -H "X-Agent-Badge: ${short}" ${base}${path}   # read PAYMENT-REQUIRED, sign it with your agentWallet, resend with PAYMENT-SIGNATURE`,
        cli: `CONCORDIUM_NETWORK=testnet HERALD_AGENT_WALLET_EXPORT=<your export> HERALD_AGENT_BADGE=${short} pnpm mcp:door   # then call knock_and_pay {url: "${base}${path}", max_price: ${Number(p.atomic) / 1e6}}`,
        mcp: `${base}/api/mcp → herald_quote {url: "${path}", badge: "${short}"}, then herald_submit with your payment_signature`,
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export const GET = withJsonErrors(handleGET, "/api/byo");
