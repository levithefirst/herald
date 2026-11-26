import { crawlDoor, resolveArticle } from "@/lib/crawl";
import { config } from "@/lib/config";
import { apiLimit, limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A full article behind Herald's door. This is the README snippet, running. */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  config(); // refuses to boot off testnet
  const lim = await apiLimit(req, "crawl");
  if (!lim.ok) return limited(lim, { "access-control-allow-origin": "*" });
  const door = crawlDoor();
  return door.next(async (_req, c: { params: Promise<{ slug: string }> }) => resolveArticle((await c.params).slug))(req, ctx);
}
