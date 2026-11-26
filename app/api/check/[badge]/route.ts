import { NextResponse } from "next/server";
import { publicVerdict, runFreeChecks } from "@/lib/badge";
import { badgeDeps } from "@/lib/deps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Free badge check: steps 1 to 7 of the door, no payment. Call it from any stack:
 *   curl https://<herald>/api/check/<badge>
 * 200 with verdict "pass" when every step passed, 403 with verdict "refused" otherwise.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ badge: string }> }) {
  const { badge } = await ctx.params;
  const v = await runFreeChecks({ badge: decodeURIComponent(badge) }, badgeDeps());
  return NextResponse.json(publicVerdict(v), {
    status: v.passed ? 200 : 403,
    headers: { "cache-control": "no-store", "access-control-allow-origin": "*" },
  });
}
