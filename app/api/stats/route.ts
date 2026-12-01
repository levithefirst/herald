import { doorStats } from "@/lib/doorstats";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Live counter for the front door: admitted and refused agents (receipts plus counted badge-less refusals). */
async function handleGET() {
  return Response.json(await doorStats(), { headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/stats");
