import { z } from "zod";
import { crawlDoor, resolveArticle } from "@/lib/crawl";
import { visit, VISITORS, type Transport } from "@/lib/visitor";
import { visitorSetupFromEnv } from "@/lib/visitor-setup";
import { checkLimit, ipKey } from "@/lib/ratelimit";
import { config } from "@/lib/config";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const DEMO_SLUG = "payer-binding";
const Body = z.object({ visitor: z.enum(VISITORS) });

/**
 * Server-side demo runner. Streams each check as it actually resolves (server-sent events).
 * Same visit() code as the CLI; the transport calls the same knock() the HTTP door route calls.
 */
async function handlePOST(req: Request) {
  config();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "visitor must be one of " + VISITORS.join(", ") }, { status: 400 });
  const visitor = parsed.data.visitor;
  const limit = await checkLimit(ipKey(req));
  if (!limit.ok) return Response.json({ error: limit.reason }, { status: 429, headers: { "retry-after": String(limit.retryAfter) } });

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
      send({ type: "start", visitor, remainingHour: limit.remainingHour });
      const url = new URL(`/api/crawl/${DEMO_SLUG}`, req.url).toString();
      const door = crawlDoor({ source: `demo:${visitor}`, onCheck: (check) => send({ type: "check", check }) });
      const resource = resolveArticle(DEMO_SLUG)!;
      // Same herald-door handler (imported as @herald/door) the /api/crawl route uses, called in-process so each check can stream.
      const transport: Transport = async (headers) => {
        const r = await door.handle({ url, headers, ip: "demo" }, resource);
        return { status: r.status, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), v])), body: r.body as Record<string, unknown> };
      };
      try {
        const r = await visit(visitor, transport, visitorSetupFromEnv(), (e) => send({ type: "event", event: e }));
        send({ type: "done", status: r.final.status, lane: r.final.headers["x-herald-lane"] ?? null, body: r.final.body, reuse: r.reuse ? { status: r.reuse.status, via: (r.reuse.body as { via?: string }).via ?? null, reasons: (r.reuse.body as { reasons?: string[] }).reasons ?? [] } : null });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : "the run failed" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

export const POST = withJsonErrors(handlePOST, "/api/demo/run");
