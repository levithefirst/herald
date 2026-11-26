import { receipts } from "@/lib/receipts";
import { VISITORS } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The last real run of each demo visitor, from the receipts log. Shown on /door labelled REPLAY. */
export async function GET() {
  try {
    const rows = await receipts().list(200);
    const last = Object.fromEntries(VISITORS.map((v) => [v, rows.find((r) => r.source === `demo:${v}`) ?? null]));
    return Response.json({ last }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ last: {} }, { status: 503 });
  }
}
