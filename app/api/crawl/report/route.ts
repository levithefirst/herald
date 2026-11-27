import { readCounters, report } from "@/lib/counters";
import { doorMode } from "@/lib/crawl";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Log-only report for the Dispatch: what share of agent traffic this week carried a valid badge. No IPs, no accounts. */
async function handleGET() {
  const since = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10);
  const rows = await readCounters(since, "crawl");
  const r = report(rows);
  return Response.json(
    {
      since,
      mode: doorMode(),
      summary: `${r.pctValidOfAll}% of agent traffic this week carried a valid badge (${r.validBadge} of ${r.total} requests).`,
      ...r,
    },
    { headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } },
  );
}

export const GET = withJsonErrors(handleGET, "/api/crawl/report");
