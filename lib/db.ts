/** Shared Neon access. Callers fall back to in-memory stores when DATABASE_URL is unset. */
export type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Record<string, unknown>[]>;

let sqlFn: Sql | undefined;
export async function sql(): Promise<Sql | null> {
  if (!process.env.DATABASE_URL) return null;
  if (!sqlFn) {
    const { neon } = await import("@neondatabase/serverless");
    sqlFn = neon(process.env.DATABASE_URL) as unknown as Sql;
  }
  return sqlFn;
}

const inits = new Map<string, Promise<void>>();
/** Runs a schema migration once per process. */
export function once(key: string, fn: () => Promise<void>): Promise<void> {
  let p = inits.get(key);
  if (!p) {
    p = fn().catch((e) => {
      inits.delete(key);
      throw e;
    });
    inits.set(key, p);
  }
  return p;
}
