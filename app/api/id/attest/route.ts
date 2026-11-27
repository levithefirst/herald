import { z } from "zod";
import { attest } from "@/lib/idattest";
import { attestDeps } from "@/lib/deps";
import { parseBadge } from "@/lib/badge";
import { apiLimit, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({ badge: z.string().min(8).max(200), presentation: z.record(z.string(), z.unknown()), nonce: z.string().regex(/^[0-9a-f]{64}$/i).optional() });

/** Step 2: post the Concordium ID presentation. Herald checks the binding, verifies it on chain, stores the attestation. */
async function handlePOST(req: Request) {
  const lim = await apiLimit(req, "id");
  if (!lim.ok) return limited(lim);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ attested: false, error: "bad_request", message: "Send {\"badge\", \"presentation\"} (and \"nonce\" for a wallet proof)." }, { status: 400 });
  let short: string;
  try {
    short = parseBadge(b.data.badge).short;
  } catch {
    return Response.json({ attested: false, error: "bad_badge", message: "That isn't a valid badge." }, { status: 400 });
  }
  const r = await attest(short, b.data.presentation, attestDeps(), b.data.nonce?.toLowerCase() ?? null);
  return Response.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });
}

export const POST = withJsonErrors(handlePOST, "/api/id/attest");
