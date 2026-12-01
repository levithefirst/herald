import { receipts } from "./receipts";
import { readCounters } from "./counters";

export interface DoorStats {
  admitted: number;
  refused: number;
  refusedWithBadge: number;
  refusedWithoutBadge: number;
  lastWithoutBadgeAt: string | null;
  lastKnockAt: string | null;
  persisted: boolean;
}

/** Admitted and refused agents: receipts plus counted badge-less refusals (what /api/stats returns). */
export async function doorStats(): Promise<DoorStats> {
  const [s, counters] = await Promise.all([
    receipts().stats().catch(() => ({ admitted: 0, refused: 0, lastAt: null })),
    readCounters("2026-01-01").catch(() => []),
  ]);
  const badgeless = counters.filter((c) => c.verdict === "no_badge" && (c.lane === "refused" || c.lane === "throttled"));
  const counted = badgeless.reduce((a, c) => a + c.n, 0);
  const lastWithoutBadgeAt = badgeless.map((c) => c.lastAt).filter((x): x is string => !!x).sort().at(-1) ?? null;
  return { admitted: s.admitted, refused: s.refused + counted, refusedWithBadge: s.refused, refusedWithoutBadge: counted, lastWithoutBadgeAt, lastKnockAt: s.lastAt, persisted: receipts().persisted };
}
