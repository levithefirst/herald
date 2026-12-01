/**
 * The demo badged visitor's X-Herald-Pass, kept server-side between runs (Neon, memory without DATABASE_URL) until
 * it expires. The next run knocks with it first, so two runs inside 15 minutes make one payment. The door still
 * checks the pass on every use (badge, wallet, scope, use count), so a stored pass can't outlive its rules.
 */
import { once, sql } from "./db";
import type { PassKeeper } from "./visitor";

let mem: { token: string; until: number } | null = null;

async function db() {
  const q = await sql();
  if (!q) return null;
  await once("demopass", async () => {
    await q`create table if not exists herald_demo_pass (key text primary key, token text not null, expires_at timestamptz not null)`;
  });
  return q;
}

export function demoPassKeeper(key = "badged", now: () => number = Date.now): PassKeeper {
  return {
    async get() {
      const q = await db().catch(() => null);
      if (q) {
        const r = (await q`select token from herald_demo_pass where key = ${key} and expires_at > ${new Date(now()).toISOString()}::timestamptz`)[0];
        return r ? String(r.token) : null;
      }
      return mem && mem.until > now() ? mem.token : null;
    },
    async set(token, expiresAt) {
      const until = expiresAt ? Date.parse(expiresAt) : now() + 15 * 60_000;
      const q = await db().catch(() => null);
      if (q) {
        await q`insert into herald_demo_pass (key, token, expires_at) values (${key}, ${token}, ${new Date(until).toISOString()})
          on conflict (key) do update set token = excluded.token, expires_at = excluded.expires_at`;
        return;
      }
      mem = { token, until };
    },
    async clear() {
      const q = await db().catch(() => null);
      if (q) await q`delete from herald_demo_pass where key = ${key}`;
      else mem = null;
    },
  };
}

export function resetMemoryDemoPass() {
  mem = null;
}

/** The live test's keeper: never offers the stored pass (so the run always pays), but still stores the new one. */
export function freshKeeper(k: PassKeeper): PassKeeper {
  return { ...k, get: async () => null };
}
