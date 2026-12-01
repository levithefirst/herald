import { z } from "zod";
import { crawlDoor, resolveArticle } from "@/lib/crawl";
import { visit, VISITORS, type Transport } from "@/lib/visitor";
import { visitorSetupFromEnv } from "@/lib/visitor-setup";
import { checkLimit, ipKey } from "@/lib/ratelimit";
import { config } from "@/lib/config";
import { withJsonErrors } from "@/lib/jsonerrors";
import { acquireWalletLock, BUSY_MESSAGE } from "@/lib/walletlock";
import { demoPassKeeper, freshKeeper } from "@/lib/demopass";
import { record } from "@/lib/receipts";
import { strangerReplayReceipt } from "@/lib/demostranger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const DEMO_SLUG = "payer-binding";
// fresh: the one-click live test on /door. It skips the stored pass so the run always shows the 402, the signed
// sponsored transfer and the access grant (the new pass is still stored for the next ordinary run).
const Body = z.object({ visitor: z.enum(VISITORS), fresh: z.boolean().optional() });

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

  // Visitors that sign a payment take their wallet's lock, so two overlapping runs never share a nonce.
  const keeper = visitor === "badged" ? demoPassKeeper() : undefined;
  const fresh = parsed.data.fresh === true && visitor === "badged";
  const setup = { ...visitorSetupFromEnv(), passKeeper: keeper && fresh ? freshKeeper(keeper) : keeper };
  const payer = visitor === "badged" ? setup.wallets.badged : visitor === "borrowed" ? setup.wallets.stranger : undefined;
  const release = payer ? await acquireWalletLock(payer.address.address, { signal: req.signal }) : async () => {};
  if (!release) return Response.json({ error: "wallet_busy", message: BUSY_MESSAGE }, { status: 409, headers: { "cache-control": "no-store" } });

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
        const r = await visit(visitor, transport, setup, (e) => send({ type: "event", event: e }));
        // The stranger has no badge, so the door only counts it; write its one replay row here.
        if (visitor === "stranger") await record(strangerReplayReceipt(r.final, `crawl:${DEMO_SLUG}`), null);
        send({ type: "done", status: r.final.status, lane: r.final.headers["x-herald-lane"] ?? null, body: r.final.body, passReused: r.passReused ?? false, reuse: r.reuse ? { status: r.reuse.status, via: (r.reuse.body as { via?: string }).via ?? null, reasons: (r.reuse.body as { reasons?: string[] }).reasons ?? [] } : null });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : "the run failed" });
      } finally {
        await release();
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

export const POST = withJsonErrors(handlePOST, "/api/demo/run");
