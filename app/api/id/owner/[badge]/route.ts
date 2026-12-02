import { attestDeps } from "@/lib/deps";
import { parseBadge } from "@/lib/badge";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Who owns this badge right now (public on chain): the account its proof must come from. Same source the proof check
 * trusts: the registry's active entry for a badge in a trusted registry. null when there is no active agent.
 */
async function handleGET(req: Request, ctx: { params: Promise<{ badge: string }> }) {
  const lim = await apiLimit(req, "id");
  if (!lim.ok) return limited(lim);
  const { badge } = await ctx.params;
  let short: string;
  try {
    short = parseBadge(decodeURIComponent(badge)).short;
  } catch {
    return Response.json({ error: "bad_badge", message: "That isn't a valid badge." }, { status: 400 });
  }
  const owner = await attestDeps().ownerOf(short);
  return Response.json({ badge: short, owner }, { headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/id/owner/[badge]");
