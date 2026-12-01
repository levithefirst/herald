import { timingSafeEqual } from "node:crypto";
import { receipts } from "@/lib/receipts";
import { settleFacts } from "@/lib/chain";
import { backfillFees } from "@/lib/feebackfill";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const token = process.env.HERALD_ADMIN_TOKEN;
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!token || got.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(token));
}

/**
 * Re-reads the sponsored fee of every paid receipt from the chain (gRPC, so it runs here on Vercel) and fixes the
 * rows that show none or 0.00. Dry run unless ?send=true. Called by `pnpm receipts:backfill-fees`.
 */
async function handlePOST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const send = new URL(req.url).searchParams.get("send") === "true";
  const rows = await backfillFees(receipts(), (tx) => settleFacts(tx, undefined, { attempts: 1 }), { send });
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  return Response.json(
    { send, total: rows.length, fixed: count("fixed"), wouldFix: count("would_fix"), ok: count("ok"), unreadable: count("unreadable"), rows: rows.filter((r) => r.status !== "ok") },
    { headers: { "cache-control": "no-store" } },
  );
}

export const POST = withJsonErrors(handlePOST, "/api/admin/backfill-fees");
