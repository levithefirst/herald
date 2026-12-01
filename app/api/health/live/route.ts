import { withJsonErrors } from "@/lib/jsonerrors";
export const dynamic = "force-dynamic";
/** Liveness only (used by CI to wait for `next start`). The full health check is /api/health. */
function handleGET() {
  return Response.json({ ok: true });
}

export const GET = withJsonErrors(handleGET, "/api/health/live");
