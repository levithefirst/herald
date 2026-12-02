import { CARD_ID_RE, cardStore, isOwner } from "@/lib/visitorcards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * An Agent Card made by /register, served exactly as stored: its SHA-256 is pinned on chain, so not one byte may change.
 * Public, like every Agent Card.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ owner: string; id: string }> }) {
  const { owner, id } = await ctx.params;
  if (!isOwner(owner) || !CARD_ID_RE.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  const body = await cardStore().get(owner, id);
  if (body === null) return Response.json({ error: "not_found" }, { status: 404 });
  return new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
}
