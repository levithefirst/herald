import { z } from "zod";
import { challenge } from "@/lib/idattest";
import { attestDeps } from "@/lib/deps";
import { parseBadge } from "@/lib/badge";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ badge: z.string().min(8).max(200) });

/** Step 1 of proving who stands behind a badge: get a single-use challenge (10 minutes). */
async function handlePOST(req: Request) {
  const lim = await apiLimit(req, "id");
  if (!lim.ok) return limited(lim);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: "bad_request", message: "Send {\"badge\": \"<badge>\"}." }, { status: 400 });
  let short: string;
  try {
    short = parseBadge(b.data.badge).short;
  } catch {
    return Response.json({ error: "bad_badge", message: "That isn't a valid badge." }, { status: 400 });
  }
  const r = await challenge(short, attestDeps());
  return Response.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });
}

export const POST = withJsonErrors(handlePOST, "/api/id/challenge");
