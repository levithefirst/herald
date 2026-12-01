import { KNOWN, last, lastRuns } from "@/lib/demolast";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The last real run of each demo visitor (REPLAY on /door and /). See lib/demolast.ts. */
async function handleGET(req: Request) {
  const one = new URL(req.url).searchParams.get("visitor");
  if (one) {
    if (!(KNOWN as readonly string[]).includes(one)) return Response.json({ error: "bad_request", message: `visitor must be one of ${KNOWN.join(", ")}` }, { status: 400 });
    return Response.json({ visitor: one, last: await last(one) }, { headers: { "cache-control": "no-store" } });
  }
  return Response.json({ last: await lastRuns() }, { headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/demo/last");
