import { paidAdmissions } from "@/lib/paidcount";
import { paidBadgeSvg } from "@/lib/paidbadge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The live paid-admission count as an image, for the README. Counted from the receipts store, like the homepage. */
export async function GET() {
  let n: number | null = null;
  try {
    n = await paidAdmissions();
  } catch {
    n = null;
  }
  return new Response(paidBadgeSvg(n), { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=60", "access-control-allow-origin": "*" } });
}
