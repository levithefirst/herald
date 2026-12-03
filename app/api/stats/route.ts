import { doorStats } from "@/lib/doorstats";
import { withJsonErrors } from "@/lib/jsonerrors";
import { paidAdmissions } from "@/lib/paidcount";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Live counter for the front door: admitted and refused agents (receipts plus counted badge-less refusals), and
 * paidAdmissions: distinct settlement transactions among admitted receipts (a pass reuse has none). It is the number
 * the homepage hero shows. null if the receipts store can't answer.
 */
async function handleGET() {
  const [stats, paid] = await Promise.all([doorStats(), paidAdmissions().catch(() => null)]);
  return Response.json({ ...stats, paidAdmissions: paid }, { headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/stats");
