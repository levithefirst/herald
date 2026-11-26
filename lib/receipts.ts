/**
 * Receipts: one row per door decision. No IPs, no owner account (only its SHA-256, for counting).
 * Neon Postgres when DATABASE_URL is set; otherwise an in-memory store that the UI labels "not persisted".
 */
import { createHash, randomUUID } from "node:crypto";
import type { Check } from "./badge";

export type ReceiptVerdict = "admitted" | "refused";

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
}

export interface ReceiptStore {
  readonly persisted: boolean;
  add(r: Receipt, ownerAccount: string | null): Promise<void>;
  list(limit: number): Promise<Receipt[]>;
  get(id: string): Promise<Receipt | null>;
  countSince(sinceIso: string, sourcePrefix: string): Promise<number>;
}

export function ownerHash(owner: string | null): string | null {
  return owner ? createHash("sha256").update(`herald-owner:${owner}`).digest("hex") : null;
}

export function newReceipt(p: Omit<Receipt, "id" | "at">): Receipt {
  return { id: randomUUID(), at: new Date().toISOString(), ...p };
}

export class MemoryReceiptStore implements ReceiptStore {
  readonly persisted = false;
  private rows: Receipt[] = [];
  async add(r: Receipt) {
    this.rows.unshift(r);
    this.rows = this.rows.slice(0, 500);
  }
  async list(limit: number) {
    return this.rows.slice(0, limit);
  }
  async get(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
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
    })();
    return this.ready;
  }

  async add(r: Receipt, owner: string | null) {
    await this.init();
    const sql = await this.sql();
    await sql`insert into herald_receipts (id, at, badge, verdict, reasons, checks, tx_hash, explorer_url, idp_name, resource, source, owner_hash)
      values (${r.id}, ${r.at}, ${r.badge}, ${r.verdict}, ${JSON.stringify(r.reasons)}, ${JSON.stringify(r.checks)}, ${r.txHash}, ${r.explorerUrl}, ${r.idpName}, ${r.resource}, ${r.source}, ${ownerHash(owner)})`;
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
