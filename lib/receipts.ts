/**
 * Receipts: one row per door decision. No IPs, no owner account (only its SHA-256, for counting).
 * Neon Postgres when DATABASE_URL is set; otherwise an in-memory store that the UI labels "not persisted".
 */
import { createHash, randomUUID } from "node:crypto";
import type { Check } from "./badge";

export type ReceiptVerdict = "admitted" | "refused";

/** Door schema: 1 = the first 10-step door (before FIX_PROMPT), 2 = the current 11-step door. Replays only show the current one. */
export const DOOR_SCHEMA_VERSION = 2;

export interface Receipt {
  id: string;
  at: string;
  badge: string | null;
  verdict: ReceiptVerdict;
  reasons: string[];
  checks: Check[];
  txHash: string | null;
  explorerUrl: string | null;
  idpName: string | null;
  resource: string;
  /** "demo:<visitor>" for runs from /door, "api" otherwise. */
  source: string;
  schemaVersion?: number;
}

export interface ReceiptStore {
  readonly persisted: boolean;
  add(r: Receipt, ownerAccount: string | null): Promise<void>;
  list(limit: number): Promise<Receipt[]>;
  get(id: string): Promise<Receipt | null>;
  countSince(sinceIso: string, sourcePrefix: string): Promise<number>;
  /** Newest receipt with exactly this source (indexed lookup, so a flood of other rows can't evict it). */
  lastBySource(source: string): Promise<Receipt | null>;
  /** Newest admitted receipt of this source that carries its own settlement transaction (a real payment, not a pass reuse). */
  lastPaidBySource(source: string): Promise<Receipt | null>;
  /** All-time totals for the live counter: admitted, refused, newest receipt time. */
  stats(): Promise<{ admitted: number; refused: number; lastAt: string | null }>;
  /** Cursor page, newest first. Cursor is the last row's `${at}|${id}`. */
  page(limit: number, cursor?: string | null): Promise<{ rows: Receipt[]; next: string | null }>;
  /**
   * The /receipts list: only the columns it renders, and only the failing checks (enough for the refusal line).
   * `dir: "older"` (default) pages back from the cursor, `"newer"` pages forward. Rows always come newest first.
   */
  pageSummary(limit: number, cursor?: string | null, dir?: "older" | "newer"): Promise<{ rows: Receipt[]; older: string | null; newer: string | null }>;
  /** How many distinct settlement transactions admitted receipts carry: paid admissions so far (a pass reuse has none). */
  paidCount(): Promise<number>;
  /** Admitted rows with a transaction, newest first (for the fee backfill). */
  listPaid(limit: number): Promise<Receipt[]>;
  /** Rewrites a paid row's reasons and checks (the fee backfill only). */
  updatePaid(id: string, reasons: string[], checks: Check[]): Promise<void>;
}

export function cursorOf(r: Receipt) {
  return `${r.at}|${r.id}`;
}

export function parseCursor(c: string | null | undefined): { at: string; id: string } | null {
  if (!c) return null;
  const i = c.lastIndexOf("|");
  if (i < 0) return null;
  const at = c.slice(0, i);
  const id = c.slice(i + 1);
  return /^\d{4}-\d{2}-\d{2}T/.test(at) && /^[0-9a-f-]{36}$/i.test(id) ? { at, id } : null;
}

export function ownerHash(owner: string | null): string | null {
  return owner ? createHash("sha256").update(`herald-owner:${owner}`).digest("hex") : null;
}

export function newReceipt(p: Omit<Receipt, "id" | "at" | "schemaVersion">): Receipt {
  return { id: randomUUID(), at: new Date().toISOString(), schemaVersion: DOOR_SCHEMA_VERSION, ...p };
}

export class MemoryReceiptStore implements ReceiptStore {
  readonly persisted = false;
  private rows: Receipt[] = [];
  private lastSource = new Map<string, Receipt>();
  async add(r: Receipt) {
    this.rows.unshift(r);
    this.rows = this.rows.slice(0, 500);
    if ((r.schemaVersion ?? 1) === DOOR_SCHEMA_VERSION) this.lastSource.set(r.source, r);
  }
  async lastBySource(source: string) {
    return this.lastSource.get(source) ?? null;
  }
  async paidCount() {
    return new Set(this.rows.filter((r) => r.verdict === "admitted" && r.txHash).map((r) => r.txHash)).size;
  }
  async lastPaidBySource(source: string) {
    return this.rows.find((r) => r.source === source && r.verdict === "admitted" && !!r.txHash && (r.schemaVersion ?? 1) === DOOR_SCHEMA_VERSION) ?? null;
  }
  async stats() {
    return { admitted: this.rows.filter((r) => r.verdict === "admitted").length, refused: this.rows.filter((r) => r.verdict === "refused").length, lastAt: this.rows[0]?.at ?? null };
  }
  async page(limit: number, cursor?: string | null) {
    const c = parseCursor(cursor);
    const from = c ? this.rows.findIndex((r) => r.at === c.at && r.id === c.id) + 1 : 0;
    const rows = this.rows.slice(from, from + limit);
    return { rows, next: rows.length === limit && from + limit < this.rows.length ? cursorOf(rows.at(-1)!) : null };
  }
  async list(limit: number) {
    return this.rows.slice(0, limit);
  }
  async get(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async pageSummary(limit: number, cursor?: string | null, dir: "older" | "newer" = "older") {
    const c = parseCursor(cursor);
    const idx = c ? this.rows.findIndex((r) => r.at === c.at && r.id === c.id) : -1;
    const [start, end] = idx < 0 ? [0, limit] : dir === "older" ? [idx + 1, idx + 1 + limit] : [Math.max(0, idx - limit), idx];
    const rows = this.rows.slice(start, end).map((r) => ({ ...r, checks: r.checks.filter((x) => x.status === "fail") }));
    return {
      rows,
      older: rows.length && Math.min(end, this.rows.length) < this.rows.length ? cursorOf(rows.at(-1)!) : null,
      newer: rows.length && start > 0 ? cursorOf(rows[0]!) : null,
    };
  }
  async listPaid(limit: number) {
    return this.rows.filter((r) => r.verdict === "admitted" && r.txHash).slice(0, limit);
  }
  async updatePaid(id: string, reasons: string[], checks: Check[]) {
    const r = this.rows.find((x) => x.id === id);
    if (r) Object.assign(r, { reasons, checks });
  }
  async countSince(sinceIso: string, prefix: string) {
    return this.rows.filter((r) => r.at >= sinceIso && r.source.startsWith(prefix)).length;
  }
}

export class NeonReceiptStore implements ReceiptStore {
  readonly persisted = true;
  private ready: Promise<void> | undefined;
  constructor(private readonly url: string) {}

  private async sql() {
    const { neon } = await import("@neondatabase/serverless");
    return neon(this.url);
  }

  private init() {
    this.ready ??= (async () => {
      const sql = await this.sql();
      await sql`create table if not exists herald_receipts (
        id text primary key,
        at timestamptz not null,
        badge text,
        verdict text not null,
        reasons jsonb not null,
        checks jsonb not null,
        tx_hash text,
        explorer_url text,
        idp_name text,
        resource text not null,
        source text not null,
        owner_hash text
      )`;
      await sql`create index if not exists herald_receipts_at on herald_receipts (at desc)`;
      await sql`create index if not exists herald_receipts_source_at on herald_receipts (source, at desc)`;
      // The /receipts list orders by (at, id) and pages on it.
      await sql`create index if not exists herald_receipts_at_id on herald_receipts (at desc, id desc)`;
      // Old rows (the first 10-step door) get 1; new rows are written with the current version.
      await sql`alter table herald_receipts add column if not exists schema_version integer not null default 1`;
    })();
    return this.ready;
  }

  async add(r: Receipt, owner: string | null) {
    await this.init();
    const sql = await this.sql();
    await sql`insert into herald_receipts (id, at, badge, verdict, reasons, checks, tx_hash, explorer_url, idp_name, resource, source, owner_hash, schema_version)
      values (${r.id}, ${r.at}, ${r.badge}, ${r.verdict}, ${JSON.stringify(r.reasons)}, ${JSON.stringify(r.checks)}, ${r.txHash}, ${r.explorerUrl}, ${r.idpName}, ${r.resource}, ${r.source}, ${ownerHash(owner)}, ${r.schemaVersion ?? DOOR_SCHEMA_VERSION})`;
  }

  async list(limit: number) {
    await this.init();
    const sql = await this.sql();
    const rows = await sql`select * from herald_receipts order by at desc limit ${limit}`;
    return rows.map(fromRow);
  }

  async get(id: string) {
    await this.init();
    const sql = await this.sql();
    const rows = await sql`select * from herald_receipts where id = ${id}`;
    return rows[0] ? fromRow(rows[0]) : null;
  }

  async lastBySource(source: string) {
    await this.init();
    const sql = await this.sql();
    const rows = await sql`select * from herald_receipts where source = ${source} and schema_version = ${DOOR_SCHEMA_VERSION} order by at desc limit 1`;
    return rows[0] ? fromRow(rows[0]) : null;
  }

  async paidCount() {
    await this.init();
    const sql = await this.sql();
    const r = (await sql`select count(distinct tx_hash)::int as n from herald_receipts where verdict = 'admitted' and tx_hash is not null`)[0] as { n: number } | undefined;
    return Number(r?.n ?? 0);
  }

  async lastPaidBySource(source: string) {
    await this.init();
    const sql = await this.sql();
    const rows = await sql`select * from herald_receipts where source = ${source} and verdict = 'admitted' and tx_hash is not null and schema_version = ${DOOR_SCHEMA_VERSION} order by at desc limit 1`;
    return rows[0] ? fromRow(rows[0]) : null;
  }

  async stats() {
    await this.init();
    const sql = await this.sql();
    const r = (await sql`select count(*) filter (where verdict = 'admitted')::int as admitted, count(*) filter (where verdict = 'refused')::int as refused, max(at) as last_at from herald_receipts`)[0] as { admitted: number; refused: number; last_at: string | null } | undefined;
    return { admitted: Number(r?.admitted ?? 0), refused: Number(r?.refused ?? 0), lastAt: r?.last_at ? new Date(r.last_at).toISOString() : null };
  }

  async page(limit: number, cursor?: string | null) {
    await this.init();
    const sql = await this.sql();
    const c = parseCursor(cursor);
    const rows = c
      ? await sql`select * from herald_receipts where (at, id) < (${c.at}::timestamptz, ${c.id}) order by at desc, id desc limit ${limit}`
      : await sql`select * from herald_receipts order by at desc, id desc limit ${limit}`;
    const out = rows.map(fromRow);
    return { rows: out, next: out.length === limit ? cursorOf(out.at(-1)!) : null };
  }

  async pageSummary(limit: number, cursor?: string | null, dir: "older" | "newer" = "older") {
    await this.init();
    const sql = await this.sql();
    const c = parseCursor(cursor);
    // Only what the list renders; the full checks stay on /receipts/<id>.
    const rows = !c
      ? await sql`select id, at, badge, verdict, reasons, tx_hash, explorer_url, idp_name, resource, source, schema_version,
          coalesce((select jsonb_agg(x) from jsonb_array_elements(checks) x where x->>'status' = 'fail'), '[]'::jsonb) as checks
          from herald_receipts order by at desc, id desc limit ${limit + 1}`
      : dir === "older"
        ? await sql`select id, at, badge, verdict, reasons, tx_hash, explorer_url, idp_name, resource, source, schema_version,
            coalesce((select jsonb_agg(x) from jsonb_array_elements(checks) x where x->>'status' = 'fail'), '[]'::jsonb) as checks
            from herald_receipts where (at, id) < (${c.at}::timestamptz, ${c.id}) order by at desc, id desc limit ${limit + 1}`
        : await sql`select * from (select id, at, badge, verdict, reasons, tx_hash, explorer_url, idp_name, resource, source, schema_version,
            coalesce((select jsonb_agg(x) from jsonb_array_elements(checks) x where x->>'status' = 'fail'), '[]'::jsonb) as checks
            from herald_receipts where (at, id) > (${c.at}::timestamptz, ${c.id}) order by at asc, id asc limit ${limit + 1}) t order by at desc, id desc`;
    const more = rows.length > limit;
    let out = rows.map(fromRow);
    if (more) out = dir === "newer" && c ? out.slice(1) : out.slice(0, limit);
    const older = dir === "older" || !c ? (more ? cursorOf(out.at(-1)!) : null) : out.length ? cursorOf(out.at(-1)!) : null;
    const newer = !c ? null : dir === "older" ? (out.length ? cursorOf(out[0]!) : null) : more ? cursorOf(out[0]!) : null;
    return { rows: out, older, newer };
  }

  async listPaid(limit: number) {
    await this.init();
    const sql = await this.sql();
    const rows = await sql`select * from herald_receipts where verdict = 'admitted' and tx_hash is not null order by at desc limit ${limit}`;
    return rows.map(fromRow);
  }

  async updatePaid(id: string, reasons: string[], checks: Check[]) {
    await this.init();
    const sql = await this.sql();
    await sql`update herald_receipts set reasons = ${JSON.stringify(reasons)}, checks = ${JSON.stringify(checks)} where id = ${id} and verdict = 'admitted'`;
  }

  async countSince(sinceIso: string, prefix: string) {
    await this.init();
    const sql = await this.sql();
    const rows = await sql`select count(*)::int as n from herald_receipts where at >= ${sinceIso} and source like ${prefix + "%"}`;
    return Number((rows[0] as { n: number } | undefined)?.n ?? 0);
  }
}

function fromRow(r: Record<string, unknown>): Receipt {
  return {
    id: String(r.id),
    at: new Date(r.at as string).toISOString(),
    badge: (r.badge as string) ?? null,
    verdict: r.verdict as ReceiptVerdict,
    reasons: r.reasons as string[],
    checks: r.checks as Check[],
    txHash: (r.tx_hash as string) ?? null,
    explorerUrl: (r.explorer_url as string) ?? null,
    idpName: (r.idp_name as string) ?? null,
    resource: String(r.resource),
    source: String(r.source),
    schemaVersion: Number(r.schema_version ?? 1),
  };
}

let store: ReceiptStore | undefined;
export function receipts(): ReceiptStore {
  store ??= process.env.DATABASE_URL ? new NeonReceiptStore(process.env.DATABASE_URL) : new MemoryReceiptStore();
  return store;
}

/** Writes a receipt but never lets a storage error change the door's answer. */
export async function record(r: Receipt, owner: string | null): Promise<boolean> {
  try {
    await receipts().add(r, owner);
    return true;
  } catch {
    return false;
  }
}
