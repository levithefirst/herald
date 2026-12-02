/**
 * Data the server renders into the first paint, so the HTML never contradicts the live state. Each read has a
 * short budget; if it runs out the page shows a neutral skeleton and the client fetches as before.
 */
import { lastRuns } from "./demolast";
import { doorStats, type DoorStats } from "./doorstats";
import { paidAdmissions } from "./paidcount";
import type { Receipt } from "./receipts";
import { agentBadge, agentWallet } from "./agentsetup";
import { providersFromEnv } from "./llmproviders";

async function within<T>(ms: number, p: Promise<T>): Promise<T | undefined> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((r) => (t = setTimeout(() => r(undefined), ms)));
  try {
    return await Promise.race([p.catch(() => undefined), timeout]);
  } finally {
    clearTimeout(t);
  }
}

export async function frontDoorData(ms = 1500): Promise<{ last?: Record<string, Receipt | null>; stats?: DoorStats; paid?: number }> {
  const [last, stats, paid] = await Promise.all([within(ms, lastRuns()), within(ms, doorStats()), within(ms, paidAdmissions())]);
  return { last, stats, paid };
}

/** Whether the hosted agent is set up and has a model, read from env on the server (no network). */
export function agentStatus(): { ready: boolean; liveModel: boolean } {
  let ready = false;
  try {
    ready = !!agentWallet() && !!agentBadge();
  } catch {
    ready = false;
  }
  return { ready, liveModel: providersFromEnv().providers.length > 0 };
}
