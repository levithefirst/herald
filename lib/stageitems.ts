/**
 * What the landing page's stage shows for each demo visitor, computed on the server from the last real runs, so the
 * client only switches between ready-made items (the check-line and reason logic never ships to the browser).
 */
import { displayReasons } from "./reasons";
import { linesFromChecks, verdictOf, type CheckLike, type StageLine, type StageVerdict } from "./verdictlines";
import { STAGE_VISITORS, type VisitorId } from "./visitorsui";

export type StageItem = { lines: StageLine[]; verdict: StageVerdict | null; reason: string; when: string } | null;

type Row = { at: string; verdict: string; reasons: string[]; checks: CheckLike[]; txHash: string | null; explorerUrl: string | null } | null | undefined;

export function stageItems(last: Record<string, Row> | undefined): Record<VisitorId, StageItem> {
  const out = {} as Record<VisitorId, StageItem>;
  for (const { id } of STAGE_VISITORS) {
    const row = last?.[id];
    out[id] = row
      ? {
          lines: linesFromChecks(row.checks, { txHash: row.txHash, explorerUrl: row.explorerUrl }),
          verdict: verdictOf(row),
          reason: displayReasons(row).join(" "),
          when: `${new Date(row.at).toUTCString().slice(5, 22)} UTC`,
        }
      : null;
  }
  return out;
}

/** The stranger's line when it has no replay row yet: badge-less knocks are only counted. */
export function badgelessLine(stats: { refusedWithoutBadge?: number; lastWithoutBadgeAt?: string | null } | undefined): string {
  if (!stats) return "The badge-less counter didn't answer in time.";
  const n = stats.refusedWithoutBadge ?? 0;
  return `Turned away to the free tier ${n} ${n === 1 ? "time" : "times"}${stats.lastWithoutBadgeAt ? `; last at ${new Date(stats.lastWithoutBadgeAt).toUTCString().slice(5, 22)} UTC` : ""}.`;
}
