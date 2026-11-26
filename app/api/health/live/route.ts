export const dynamic = "force-dynamic";
/** Liveness only (used by CI to wait for `next start`). The full health check is /api/health. */
export function GET() {
  return Response.json({ ok: true });
}
