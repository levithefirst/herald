import { NextResponse } from "next/server";
import { parseBadge, publicVerdict, runFreeChecks } from "@/lib/badge";
import { badgeDeps } from "@/lib/deps";
import { FREE_STEPS } from "@/lib/steps";
import { withJsonErrors } from "@/lib/jsonerrors";
import { checkNetwork, mainnetFreeCheck } from "@/lib/mainnetcheck";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS = { "access-control-allow-origin": "*", "cache-control": "no-store" };

/**
 * Free badge check: the free steps of the door (1 to 7), no payment. Any of these work:
 *   /api/check/<short badge>
 *   /api/check/ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:<short>     (CAIP-19, unencoded)
 *   /api/check?badge=<badge>
 * 200 with verdict "pass", 403 with verdict "refused", 400 JSON for a malformed badge.
 */
async function handleGET(req: Request, ctx: { params: Promise<{ badge?: string[] }> }) {
  const { badge: parts } = await ctx.params;
  const fromPath = parts?.length ? parts.map((p) => decodeURIComponent(p)).join("/") : null;
  const fromQuery = new URL(req.url).searchParams.get("badge");
  const badge = (fromPath ?? fromQuery ?? "").trim();
  if (!badge) {
    return NextResponse.json(
      { error: "missing_badge", message: "Put a badge in the path (/api/check/<badge>) or the query (/api/check?badge=<badge>)." },
      { status: 400, headers: CORS },
    );
  }
  // HERALD_CHECK_NETWORK=mainnet: the same free steps against the mainnet registry, read-only and log-only (always 200).
  if (checkNetwork() === "mainnet") {
    const m = await mainnetFreeCheck(badge);
    return NextResponse.json({ ...m, freeSteps: 6 }, { status: 200, headers: CORS });
  }
  try {
    parseBadge(badge);
  } catch {
    return NextResponse.json({ error: "bad_badge", message: "That isn't a valid badge: use the short Base58 form or CAIP-19 ccd:<chain>/cis-2:<short>." }, { status: 400, headers: CORS });
  }
  const v = await runFreeChecks({ badge, source: fromPath ? "URL path" : "query" }, badgeDeps());
  return NextResponse.json({ ...publicVerdict(v), freeSteps: FREE_STEPS }, { status: v.passed ? 200 : 403, headers: CORS });
}

export const GET = withJsonErrors(handleGET, "/api/check/[[...badge]]");
