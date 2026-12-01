/**
 * Two small Neon tables (memory fallback) that survive cold starts:
 *  - herald_windows: fixed-window hit counts (free tier, rate limits). Keys are hashed; no IPs stored.
 *  - herald_counters: per-day aggregates (lane x verdict) for the report and for badge-less refusals,
 *    which are counted instead of written as receipt rows.
 */
import { createHash } from "node:crypto";
import { once, sql } from "./db";

export function hashKey(scope: string, raw: string): string {
  return `${scope}:${createHash("sha256").update(`herald:${scope}:${raw}`).digest("hex").slice(0, 24)}`;
}

/** One line, no secrets: connection strings and hosts are cut out of the driver's message. */
export function counterWarning(what: string, e: unknown): string {
  const raw = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  const clean = raw.replace(/postgres(ql)?:\/\/\S+/gi, "<db-url>").replace(/[a-z0-9-]+(\.[a-z0-9-]+)*\.(neon\.tech|neon\.build)\S*/gi, "<db-host>").replace(/\s+/g, " ");
  return `[counters] ${what} failed, counted in memory on this instance only: ${clean.slice(0, 140)}`;
}

let warn: (line: string) => void = (l) => console.warn(l);
/** Tests capture the warning line. */
export function setCounterWarn(f: (line: string) => void) {
  warn = f;
}

const memWindows = new Map<string, { start: number; n: number }>();
const memCounters = new Map<string, number>();
const memLastAt = new Map<string, string>();

async function db() {
  const q = await sql();
  if (!q) return null;
  await once("counters", async () => {
    await q`create table if not exists herald_windows (key text not null, window_start timestamptz not null, n integer not null, primary key (key, window_start))`;
    await q`create table if not exists herald_counters (day date not null, scope text not null, lane text not null, verdict text not null, n integer not null, primary key (day, scope, lane, verdict))`;
    // When the row was last bumped, so the front page can say "last at …" for badge-less refusals.
    await q`alter table herald_counters add column if not exists last_at timestamptz`;
  });
  return q;
}

/** Where the window counts last went: "neon" (shared by every instance) or "memory" (this instance only). */
const backend = { last: "memory" as "neon" | "memory", fallbacks: 0, lastError: null as string | null, lastFallbackAt: null as string | null };

export function counterBackend() {
  return { backend: backend.last, shared: backend.last === "neon", fallbacks: backend.fallbacks, lastError: backend.lastError, lastFallbackAt: backend.lastFallbackAt, configured: !!process.env.DATABASE_URL };
}

function fellBack(what: string, e: unknown) {
  backend.last = "memory";
  backend.fallbacks++;
  backend.lastFallbackAt = new Date().toISOString();
  const line = counterWarning(what, e);
  backend.lastError = line.slice(0, 200);
  warn(line);
}

/**
 * Adds one hit to `key` in the current fixed window and returns the count (including this hit). Neon is the source
 * of truth; a fallback to memory (which every isolate counts on its own) logs a line and shows on /api/health.
 */
export async function hitWindow(key: string, windowMs: number, now = Date.now()): Promise<number> {
  const start = now - (now % windowMs);
  const q = await db().catch((e) => {
    if (process.env.DATABASE_URL) fellBack("hitWindow (connect)", e);
    return null;
  });
  if (q) {
    try {
      const r = await q`insert into herald_windows (key, window_start, n) values (${key}, ${new Date(start).toISOString()}::timestamptz, 1)
        on conflict (key, window_start) do update set n = herald_windows.n + 1 returning n`;
      if (Math.random() < 0.02) await q`delete from herald_windows where window_start < now() - interval '2 days'`;
      backend.last = "neon";
      return Number(r[0]?.n ?? 1);
    } catch (e) {
      fellBack("hitWindow", e);
    }
  }
  const e = memWindows.get(key);
  const n = e && e.start === start ? e.n + 1 : 1;
  memWindows.set(key, { start, n });
  return n;
}

export type CounterVerdict = "valid_badge" | "invalid_badge" | "no_badge";

export async function bumpCounter(scope: string, lane: string, verdict: CounterVerdict, day = new Date().toISOString().slice(0, 10)) {
  const q = await db().catch((e) => {
    warn(counterWarning(`bumpCounter ${scope}/${lane}/${verdict} (connect)`, e));
    return null;
  });
  if (q) {
    try {
      await q`insert into herald_counters (day, scope, lane, verdict, n, last_at) values (${day}::date, ${scope}, ${lane}, ${verdict}, 1, now())
        on conflict (day, scope, lane, verdict) do update set n = herald_counters.n + 1, last_at = now()`;
      return;
    } catch (e) {
      warn(counterWarning(`bumpCounter ${scope}/${lane}/${verdict}`, e));
    }
  }
  const k = [day, scope, lane, verdict].join("|");
  memCounters.set(k, (memCounters.get(k) ?? 0) + 1);
  memLastAt.set(k, new Date().toISOString());
}

export interface CounterRow {
  day: string;
  scope: string;
  lane: string;
  verdict: CounterVerdict;
  n: number;
  lastAt?: string | null;
}

export async function readCounters(sinceDay: string, scope?: string): Promise<CounterRow[]> {
  const q = await db().catch((e) => {
    warn(counterWarning("readCounters (connect)", e));
    return null;
  });
  if (q) {
    try {
      const rows = scope
        ? await q`select day::text as day, scope, lane, verdict, n, last_at from herald_counters where day >= ${sinceDay} and scope = ${scope}`
        : await q`select day::text as day, scope, lane, verdict, n, last_at from herald_counters where day >= ${sinceDay}`;
      return rows.map((r) => ({ day: String(r.day), scope: String(r.scope), lane: String(r.lane), verdict: r.verdict as CounterVerdict, n: Number(r.n), lastAt: r.last_at ? new Date(r.last_at as string).toISOString() : null }));
    } catch (e) {
      warn(counterWarning("readCounters", e));
    }
  }
  return [...memCounters.entries()]
    .map(([k, n]) => {
      const [day, sc, lane, verdict] = k.split("|") as [string, string, string, CounterVerdict];
      return { day, scope: sc, lane, verdict, n, lastAt: memLastAt.get(k) ?? null };
    })
    .filter((r) => r.day >= sinceDay && (!scope || r.scope === scope));
}

export function resetMemoryCounters() {
  memWindows.clear();
  memCounters.clear();
  memLastAt.clear();
}

/** "X% of agent traffic this week carried a valid badge", plus counts by lane and verdict. */
export function report(rows: CounterRow[]) {
  const total = rows.reduce((a, r) => a + r.n, 0);
  const by = (f: (r: CounterRow) => string) => rows.reduce<Record<string, number>>((m, r) => ((m[f(r)] = (m[f(r)] ?? 0) + r.n), m), {});
  const byVerdict = by((r) => r.verdict);
  const valid = byVerdict.valid_badge ?? 0;
  const withBadge = valid + (byVerdict.invalid_badge ?? 0);
  return {
    total,
    withBadge,
    validBadge: valid,
    pctValidOfAll: total ? Math.round((valid / total) * 1000) / 10 : 0,
    pctValidOfBadged: withBadge ? Math.round((valid / withBadge) * 1000) / 10 : 0,
    byLane: by((r) => r.lane),
    byVerdict,
  };
}
