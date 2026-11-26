import { receipts } from "@/lib/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public receipts log, newest first, cursor-paged (`?cursor=<next>`). No IPs, no owner accounts. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const limit = Math.min(Number(u.searchParams.get("limit") ?? 50) || 50, 200);
  const store = receipts();
  try {
    const { rows, next } = await store.page(limit, u.searchParams.get("cursor"));
    return Response.json({ persisted: store.persisted, receipts: rows, next }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ persisted: store.persisted, receipts: [], next: null, error: "receipts store unavailable" }, { status: 503 });
  }
}
