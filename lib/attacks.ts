/**
 * The measured attack table: five attacks, each tried several times against a naive API-key gate and against
 * Herald on testnet. The raw results live in docs/attacks.json (written by scripts/attacks.ts); everything the
 * README and /publish show is computed from that file, never typed in. Client-safe: no Node imports.
 */

export type AttackId = "no-badge" | "revoked" | "stolen-proof" | "fake-payment" | "owner-mismatch";

export interface Attempt {
  n: number;
  /** What was sent, without any secret: method, path, and the names (not values) of the headers. */
  request: { method: string; path: string; headers: string[]; note: string };
  status: number | null;
  /** The attacker got the protected content. */
  admitted: boolean;
  /** A completed attempt that did not get the content. An attempt that errored (network, rate limit) is neither. */
  blocked: boolean;
  /** Set when the attempt did not complete; it is not counted as blocked or admitted. */
  error: string | null;
  reason: string | null;
  ms: number;
}

export interface GateResult {
  attempts: Attempt[];
}

export interface AttackRow {
  id: AttackId;
  label: string;
  /** One plain sentence: what the attacker tries. */
  what: string;
  naive: GateResult;
  herald: GateResult;
}

export interface AttackRun {
  meta: {
    ranAt: string;
    base: string;
    network: "testnet";
    runsPerAttack: number;
    commit: string | null;
    naiveGate: string;
    heraldTarget: string;
    notes: string[];
  };
  attacks: AttackRow[];
}

export interface Score {
  blocked: number;
  /** Completed attempts (blocked or admitted). Errored attempts are not in here. */
  attempts: number;
  errors: number;
}

export function score(g: GateResult): Score {
  const done = g.attempts.filter((a) => !a.error);
  return { blocked: done.filter((a) => a.blocked).length, attempts: done.length, errors: g.attempts.length - done.length };
}

export function totals(run: AttackRun): { naive: Score; herald: Score } {
  const sum = (pick: (r: AttackRow) => GateResult): Score => {
    const s = run.attacks.map((r) => score(pick(r)));
    return { blocked: s.reduce((a, x) => a + x.blocked, 0), attempts: s.reduce((a, x) => a + x.attempts, 0), errors: s.reduce((a, x) => a + x.errors, 0) };
  };
  return { naive: sum((r) => r.naive), herald: sum((r) => r.herald) };
}

export const outOf = (s: Score) => `${s.blocked} of ${s.attempts}`;

/** The table as Markdown, for the README. One row per attack, then a total row. */
export function attackMarkdown(run: AttackRun): string {
  const rows = run.attacks.map((r) => `| ${r.label} | ${outOf(score(r.naive))} | ${outOf(score(r.herald))} |`);
  const t = totals(run);
  return ["| Attack, tried 3 times each | Naive API-key gate: blocked | Herald on testnet: blocked |", "|---|---|---|", ...rows, `| **All five** | **${outOf(t.naive)}** | **${outOf(t.herald)}** |`].join("\n");
}

export function ranOn(run: AttackRun): string {
  return new Date(run.meta.ranAt).toUTCString().slice(5, 22) + " UTC";
}
