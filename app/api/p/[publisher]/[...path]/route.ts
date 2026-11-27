import { publisher, publisherDoor, publisherResource } from "@/lib/publishers";
import { heraldEngine } from "@/lib/engine";
import { config } from "@/lib/config";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ publisher: string; path: string[] }> };

/** Reverse-proxy door: one per HERALD_PUBLISHERS entry. Admitted requests are forwarded to the publisher's origin. */
async function handleGET(req: Request, ctx: Ctx) {
  config(); // refuses to boot off testnet
  const lim = await apiLimit(req, "crawl");
  if (!lim.ok) return limited(lim, { "access-control-allow-origin": "*" });
  const { publisher: id, path } = await ctx.params;
  const p = publisher(id);
  if (!p) return Response.json({ error: "unknown_publisher", message: "No publisher with that id behind this door." }, { status: 404, headers: { "access-control-allow-origin": "*" } });
  if (!p.payTo && p.mode === "enforce" && p.id !== "dispatch") return Response.json({ error: "unavailable", message: "This publisher has no payTo set, so the door is closed." }, { status: 503 });
  const search = new URL(req.url).search;
  return publisherDoor(p, heraldEngine()).next(async () => publisherResource(p, path, search))(req, ctx);
}

export const GET = withJsonErrors(handleGET, "/api/p/[publisher]/[...path]");
