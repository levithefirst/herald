/**
 * X-Herald-Pass: what one payment buys. A short, HMAC-signed token (HERALD_PASS_SECRET) bound to the badge and its
 * agentWallet, scoped to a resource family, valid 15 minutes for up to 50 requests. Use counts live in Neon
 * (herald_passes) so they survive cold starts. The door still re-runs the free checks (cached 60 s) on every use,
 * so revoking the badge kills the pass within a minute.
 */
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { once, sql } from "./db";
import { PASS_MAX_USES, PASS_MINUTES } from "./pricing";

export interface PassClaims {
  v: 1;
  id: string;
  badge: string;
  wallet: string;
  scope: string;
  exp: number;
  max: number;
  tx: string;
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function passScope(resource: string) {
  return resource.split(":")[0] || resource;
}

export function issuePass(c: Omit<PassClaims, "v" | "id" | "exp" | "max"> & { now?: number; minutes?: number; max?: number }, secret: string): { token: string; claims: PassClaims } {
  const now = c.now ?? Date.now();
  const claims: PassClaims = { v: 1, id: randomUUID(), badge: c.badge, wallet: c.wallet, scope: c.scope, tx: c.tx, exp: now + (c.minutes ?? PASS_MINUTES) * 60_000, max: c.max ?? PASS_MAX_USES };
  const body = b64u(JSON.stringify(claims));
  const sig = b64u(createHmac("sha256", secret).update(`herald-pass.${body}`).digest());
  return { token: `hp1.${body}.${sig}`, claims };
}

export type PassCheck = { ok: true; claims: PassClaims } | { ok: false; why: "malformed" | "bad_signature" | "expired" | "wrong_scope" | "wrong_badge" };

export function verifyPass(token: string, secret: string, expect: { scope: string; badge: string | null; now?: number }): PassCheck {
  const m = token.match(/^hp1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/);
  if (!m) return { ok: false, why: "malformed" };
  const want = createHmac("sha256", secret).update(`herald-pass.${m[1]}`).digest();
  const got = Buffer.from(m[2]!, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return { ok: false, why: "bad_signature" };
  let claims: PassClaims;
  try {
    claims = JSON.parse(Buffer.from(m[1]!, "base64url").toString("utf8"));
  } catch {
    return { ok: false, why: "malformed" };
  }
  if (claims.v !== 1) return { ok: false, why: "malformed" };
  if ((expect.now ?? Date.now()) > claims.exp) return { ok: false, why: "expired" };
  if (claims.scope !== expect.scope) return { ok: false, why: "wrong_scope" };
  if (expect.badge && claims.badge !== expect.badge) return { ok: false, why: "wrong_badge" };
  return { ok: true, claims };
}

export const PASS_MESSAGES: Record<string, string> = {
  malformed: "That pass isn't one of mine.",
  bad_signature: "That pass isn't one of mine.",
  expired: "That pass expired. Pay again for a new one.",
  wrong_scope: "That pass is for a different part of this site.",
  wrong_badge: "That pass belongs to a different badge.",
  used_up: "That pass is used up. Pay again for a new one.",
  wallet_changed: "The badge's agentWallet changed since this pass was bought.",
};

export interface PassStore {
  /** Records one use; returns the uses left after it, or -1 if none were left. */
  use(c: PassClaims): Promise<number>;
}

export class MemoryPassStore implements PassStore {
  uses = new Map<string, number>();
  async use(c: PassClaims) {
    const n = this.uses.get(c.id) ?? 0;
    if (n >= c.max) return -1;
    this.uses.set(c.id, n + 1);
    return c.max - n - 1;
  }
}

class NeonPassStore implements PassStore {
  async use(c: PassClaims) {
    const q = (await sql())!;
    await once("passes", async () => {
      await q`create table if not exists herald_passes (id text primary key, badge text not null, scope text not null, tx text, expires_at timestamptz not null, uses integer not null, max_uses integer not null)`;
    });
    await q`insert into herald_passes (id, badge, scope, tx, expires_at, uses, max_uses) values (${c.id}, ${c.badge}, ${c.scope}, ${c.tx}, ${new Date(c.exp).toISOString()}, 0, ${c.max}) on conflict (id) do nothing`;
    const r = await q`update herald_passes set uses = uses + 1 where id = ${c.id} and uses < max_uses returning uses, max_uses`;
    if (!r[0]) return -1;
    return Number(r[0].max_uses) - Number(r[0].uses);
  }
}

let store: PassStore | undefined;
export function passStore(): PassStore {
  store ??= process.env.DATABASE_URL ? new NeonPassStore() : new MemoryPassStore();
  return store;
}

export function passSecret(): string | null {
  const s = process.env.HERALD_PASS_SECRET;
  return s && s.length >= 16 ? s : null;
}
