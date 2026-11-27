import { receipts } from "@/lib/receipts";
import { readCounters } from "@/lib/counters";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Live counter for the front door: admitted and refused agents (receipts plus counted badge-less refusals). */
async function handleGET() {
  const [s, counters] = await Promise.all([
    receipts().stats().catch(() => ({ admitted: 0, refused: 0, lastAt: null })),
    readCounters("2026-01-01").catch(() => []),
  ]);
  const badgeless = counters.filter((c) => c.verdict === "no_badge" && (c.lane === "refused" || c.lane === "throttled"));
  const counted = badgeless.reduce((a, c) => a + c.n, 0);
  const lastWithoutBadgeAt = badgeless.map((c) => c.lastAt).filter((x): x is string => !!x).sort().at(-1) ?? null;
  return Response.json(
    { admitted: s.admitted, refused: s.refused + counted, refusedWithBadge: s.refused, refusedWithoutBadge: counted, lastWithoutBadgeAt, lastKnockAt: s.lastAt, persisted: receipts().persisted },
    { headers: { "cache-control": "no-store" } },
  );
}

export const GET = withJsonErrors(handleGET, "/api/stats");
