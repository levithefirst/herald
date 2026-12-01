/** Every unknown /api/* path answers JSON, never HTML or a redirect. */
export const dynamic = "force-dynamic";

function notFound(req: Request) {
  const path = new URL(req.url).pathname;
  return Response.json(
    { error: "not_found", message: `No API at ${path}. Try /api/check/<badge>, /api/crawl, /api/mcp, /api/receipts or /api/health.` },
    { status: 404, headers: { "access-control-allow-origin": "*", "cache-control": "no-store" } },
  );
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
export const HEAD = notFound;
