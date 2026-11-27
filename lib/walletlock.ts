/**
 * One run per agent wallet at a time. Two runs signing from the same account read the same nonce, and one payment is
 * refused (`preflight_nonce_mismatch`). The lock is a Neon row with a 90 s TTL (memory when DATABASE_URL is unset),
 * taken around quote → sign → settle. A second run waits up to 20 s, then gets a clear 409.
 */
import { randomUUID } from "node:crypto";
import { once, sql } from "./db";

export const LOCK_TTL_MS = 90_000;
export const LOCK_WAIT_MS = 20_000;
export const BUSY_MESSAGE = "Another run is using this agent's wallet right now. Try again in a minute.";

const mem = new Map<string, { holder: string; until: number }>();

async function db() {
  const q = await sql();
  if (!q) return null;
  await once("locks", async () => {
    await q`create table if not exists herald_locks (key text primary key, holder text not null, expires_at timestamptz not null)`;
  });
  return q;
}

/** Tries once. True if this holder now owns the lock. */
export async function tryLock(key: string, holder: string, now = Date.now()): Promise<boolean> {
  const q = await db().catch(() => null);
  if (q) {
    const until = new Date(now + LOCK_TTL_MS).toISOString();
    const r = await q`insert into herald_locks (key, holder, expires_at) values (${key}, ${holder}, ${until})
      on conflict (key) do update set holder = excluded.holder, expires_at = excluded.expires_at
      where herald_locks.expires_at < ${new Date(now).toISOString()}::timestamptz or herald_locks.holder = excluded.holder
      returning holder`;
    return r[0]?.holder === holder;
  }
  const cur = mem.get(key);
  if (cur && cur.until > now && cur.holder !== holder) return false;
  mem.set(key, { holder, until: now + LOCK_TTL_MS });
  return true;
}

export async function unlock(key: string, holder: string): Promise<void> {
  const q = await db().catch(() => null);
  if (q) {
    await q`delete from herald_locks where key = ${key} and holder = ${holder}`.catch(() => {});
    return;
  }
  if (mem.get(key)?.holder === holder) mem.delete(key);
}

/** Waits for the wallet's lock. Returns a release function, or null if it's still busy after `waitMs` (or aborted). */
export async function acquireWalletLock(wallet: string, o: { waitMs?: number; pollMs?: number; signal?: AbortSignal } = {}): Promise<(() => Promise<void>) | null> {
  const key = `wallet:${wallet}`;
  const holder = randomUUID();
  const deadline = Date.now() + (o.waitMs ?? LOCK_WAIT_MS);
  for (;;) {
    if (o.signal?.aborted) return null;
    if (await tryLock(key, holder)) return () => unlock(key, holder);
    if (Date.now() >= deadline) return null;
    await new Promise((r) => setTimeout(r, o.pollMs ?? 500));
  }
}

export type Locked<T> = { ok: true; value: T } | { ok: false; busy: true; message: string };

/**
 * Runs `fn` holding the wallet's lock. Waits up to `waitMs` for it (polling), then gives up without running `fn`.
 * An aborted signal stops the wait too.
 */
export async function withWalletLock<T>(wallet: string, fn: () => Promise<T>, o: { waitMs?: number; pollMs?: number; signal?: AbortSignal } = {}): Promise<Locked<T>> {
  const release = await acquireWalletLock(wallet, o);
  if (!release) return { ok: false, busy: true, message: o.signal?.aborted ? "The run was cancelled before it started. Nothing was paid." : BUSY_MESSAGE };
  try {
    return { ok: true, value: await fn() };
  } finally {
    await release();
  }
}

export function resetMemoryLocks() {
  mem.clear();
}
