/**
 * Fixes the sponsored fee on paid receipts (the "0.00 CCD" rows). The chain is read inside the deployment (gRPC on
 * Vercel), so this script only calls the admin route.
 *
 *   HERALD_ADMIN_TOKEN=... pnpm receipts:backfill-fees -- --base https://useherald.vercel.app [--send]
 *
 * Dry run by default. Prints one line per row it would change. Never prints the token.
 */
import { args, fail, need } from "./_common";

async function main() {
  const a = args();
  const base = need(a, "base", "Herald URL, e.g. https://useherald.vercel.app").replace(/\/$/, "");
  const token = process.env.HERALD_ADMIN_TOKEN ?? fail("set HERALD_ADMIN_TOKEN");
  const send = a.send === "true" || process.argv.includes("--send");
  const r = await fetch(`${base}/api/admin/backfill-fees${send ? "?send=true" : ""}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  const j = (await r.json()) as { error?: string; total: number; fixed: number; wouldFix: number; ok: number; unreadable: number; rows: { txHash: string; before: string; after: string | null; status: string }[] };
  if (!r.ok) fail(`${r.status} ${j.error ?? ""}`);
  for (const row of j.rows) console.log(`${row.status.padEnd(10)} ${row.txHash.slice(0, 10)}…  ${row.before}\n           → ${row.after ?? "(fee not readable from the chain yet)"}`);
  console.log(`${send ? "SENT" : "DRY RUN"}: ${j.total} paid receipts, ${send ? `${j.fixed} fixed` : `${j.wouldFix} would be fixed`}, ${j.ok} already right, ${j.unreadable} unreadable`);
}

main().catch(fail);
