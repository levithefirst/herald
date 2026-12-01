/**
 * Concordium ID challenges (single-use nonces, 10-minute TTL) and attestations (30 days).
 * Attestations hold the badge, its owner account (public on chain), the statement, the block hash
 * and the presentation, which reveals nothing but the statement. No personal data.
 */
import { randomBytes } from "node:crypto";
import { ATTESTATION_TTL_MS } from "./idproof";
import { once, sql } from "./db";

export interface IssuedNonce {
  nonceHex: string;
  badge: string;
  issuedAt: number;
  usedAt: number | null;
}

export interface Attestation {
  badge: string;
  ownerAccount: string;
  statement: string;
  verifiedAt: string;
  blockHash: string;
  presentation: unknown;
  anchorTx: string | null;
  expiresAt: string;
  /** "vp-v1" (CLI, VerifiablePresentationV1) or "web3id-v0" (Concordium Browser Wallet). Older rows are vp-v1. */
  format?: "web3id-v0" | "vp-v1";
}

export interface IdStore {
  readonly persisted: boolean;
  issue(badge: string, now?: number): Promise<IssuedNonce>;
  getNonce(nonceHex: string): Promise<IssuedNonce | null>;
  /** Marks a nonce used. Returns false if it was already used (single use, race-safe in Postgres). */
  consume(nonceHex: string, now?: number): Promise<boolean>;
  saveAttestation(a: Attestation): Promise<void>;
  getAttestation(badge: string): Promise<Attestation | null>;
  /** Sets the anchor tx, only if the row is still the attestation made at `verifiedAt`. */
  setAnchor(badge: string, verifiedAt: string, txHash: string): Promise<void>;
  /** Attestations with no anchor tx yet (for the backfill script). */
  listUnanchored(): Promise<Attestation[]>;
}

export class MemoryIdStore implements IdStore {
  readonly persisted = false;
  nonces = new Map<string, IssuedNonce>();
  atts = new Map<string, Attestation>();
  async issue(badge: string, now = Date.now()) {
    const n = { nonceHex: randomBytes(32).toString("hex"), badge, issuedAt: now, usedAt: null };
    this.nonces.set(n.nonceHex, n);
    return n;
  }
  async getNonce(h: string) {
    return this.nonces.get(h) ?? null;
  }
  async consume(h: string, now = Date.now()) {
    const n = this.nonces.get(h);
    if (!n || n.usedAt !== null) return false;
    n.usedAt = now;
    return true;
  }
  async saveAttestation(a: Attestation) {
    this.atts.set(a.badge, a);
  }
  async getAttestation(b: string) {
    return this.atts.get(b) ?? null;
  }
  async setAnchor(b: string, verifiedAt: string, txHash: string) {
    const a = this.atts.get(b);
    if (a && a.verifiedAt === verifiedAt) a.anchorTx = txHash;
  }
  async listUnanchored() {
    return [...this.atts.values()].filter((a) => !a.anchorTx);
  }
}

class NeonIdStore implements IdStore {
  readonly persisted = true;
  private async db() {
    const q = (await sql())!;
    await once("id", async () => {
      await q`create table if not exists herald_id_nonces (nonce text primary key, badge text not null, issued_at timestamptz not null, used_at timestamptz)`;
      await q`create table if not exists herald_id_attestations (
        badge text primary key, owner_account text not null, statement text not null, verified_at timestamptz not null,
        block_hash text not null, presentation_json jsonb not null, anchor_tx text, expires_at timestamptz not null)`;
      await q`alter table herald_id_attestations add column if not exists format text not null default 'vp-v1'`;
    });
    return q;
  }
  async issue(badge: string, now = Date.now()) {
    const q = await this.db();
    const n = { nonceHex: randomBytes(32).toString("hex"), badge, issuedAt: now, usedAt: null };
    await q`insert into herald_id_nonces (nonce, badge, issued_at) values (${n.nonceHex}, ${badge}, ${new Date(now).toISOString()})`;
    await q`delete from herald_id_nonces where issued_at < now() - interval '1 day'`;
    return n;
  }
  async getNonce(h: string) {
    const q = await this.db();
    const r = (await q`select * from herald_id_nonces where nonce = ${h}`)[0];
    if (!r) return null;
    return { nonceHex: String(r.nonce), badge: String(r.badge), issuedAt: new Date(r.issued_at as string).getTime(), usedAt: r.used_at ? new Date(r.used_at as string).getTime() : null };
  }
  async consume(h: string, now = Date.now()) {
    const q = await this.db();
    const r = await q`update herald_id_nonces set used_at = ${new Date(now).toISOString()} where nonce = ${h} and used_at is null returning nonce`;
    return r.length === 1;
  }
  async saveAttestation(a: Attestation) {
    const q = await this.db();
    await q`insert into herald_id_attestations (badge, owner_account, statement, verified_at, block_hash, presentation_json, anchor_tx, expires_at, format)
      values (${a.badge}, ${a.ownerAccount}, ${a.statement}, ${a.verifiedAt}, ${a.blockHash}, ${JSON.stringify(a.presentation)}, ${a.anchorTx}, ${a.expiresAt}, ${a.format ?? "vp-v1"})
      on conflict (badge) do update set owner_account = excluded.owner_account, statement = excluded.statement, verified_at = excluded.verified_at,
        block_hash = excluded.block_hash, presentation_json = excluded.presentation_json, anchor_tx = excluded.anchor_tx, expires_at = excluded.expires_at, format = excluded.format`;
  }
  async setAnchor(b: string, verifiedAt: string, txHash: string) {
    const q = await this.db();
    await q`update herald_id_attestations set anchor_tx = ${txHash} where badge = ${b} and verified_at = ${verifiedAt}`;
  }
  async listUnanchored() {
    const q = await this.db();
    const rows = await q`select * from herald_id_attestations where anchor_tx is null order by verified_at`;
    return rows.map((r) => this.row(r));
  }
  async getAttestation(b: string) {
    const q = await this.db();
    const r = (await q`select * from herald_id_attestations where badge = ${b}`)[0];
    if (!r) return null;
    return this.row(r);
  }
  private row(r: Record<string, unknown>): Attestation {
    return {
      badge: String(r.badge),
      ownerAccount: String(r.owner_account),
      statement: String(r.statement),
      verifiedAt: new Date(r.verified_at as string).toISOString(),
      blockHash: String(r.block_hash),
      presentation: r.presentation_json,
      anchorTx: (r.anchor_tx as string) ?? null,
      expiresAt: new Date(r.expires_at as string).toISOString(),
      format: r.format === "web3id-v0" ? ("web3id-v0" as const) : ("vp-v1" as const),
    };
  }
}

let store: IdStore | undefined;
export function idStore(): IdStore {
  store ??= process.env.DATABASE_URL ? new NeonIdStore() : new MemoryIdStore();
  return store;
}

export function attestationExpiry(verifiedAt: Date) {
  return new Date(verifiedAt.getTime() + ATTESTATION_TTL_MS).toISOString();
}
