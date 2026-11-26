import { receipts } from "@/lib/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public receipts log. No IPs, no owner accounts. */
export async function GET(req: Request) {
  const limit = Math.min(Number(new URL(req.url).searchParams.get("limit") ?? 50) || 50, 200);
  const store = receipts();
  try {
    const rows = await store.list(limit);
    return Response.json({ persisted: store.persisted, receipts: rows }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ persisted: store.persisted, receipts: [], error: "receipts store unavailable" }, { status: 503 });
  }
}
