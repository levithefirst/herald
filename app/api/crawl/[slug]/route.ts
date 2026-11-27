import { crawlDoor, resolveArticle } from "@/lib/crawl";
import { config } from "@/lib/config";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";
import { counterBackend } from "@/lib/counters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A full article behind Herald's door. This is the README snippet, running. */
async function handleGET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  config(); // refuses to boot off testnet
  const lim = await apiLimit(req, "crawl");
  if (!lim.ok) return limited(lim, { "access-control-allow-origin": "*" });
  const door = crawlDoor();
  const res = await door.next(async (_req, c: { params: Promise<{ slug: string }> }) => resolveArticle((await c.params).slug))(req, ctx);
  // Says whether the free-tier count is shared (Neon) or this instance's only (memory), so the cap can be checked.
  const headers = new Headers(res.headers);
  headers.set("x-herald-counter", counterBackend().backend);
  headers.set("access-control-expose-headers", `${headers.get("access-control-expose-headers") ?? ""}, X-Herald-Counter, X-Herald-Free-Remaining`.replace(/^, /, ""));
  return new Response(res.body, { status: res.status, headers });
}

export const GET = withJsonErrors(handleGET, "/api/crawl/[slug]");
