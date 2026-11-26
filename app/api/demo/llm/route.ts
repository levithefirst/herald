import { runAgent } from "@/lib/llmagent";
import { agentBadge, agentWallet, inProcessTools } from "@/lib/agentsetup";
import { apiLimit, checkLimit, ipKey, limited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * The "Real AI agent" on /door. Streams the model's tool calls (server-sent events). Mistral is called directly
 * with MISTRAL_API_KEY. Without a key, or if Mistral fails before paying, the SCRIPTED fallback runs the same real
 * steps and says so. A missing wallet or badge is a clear JSON message, never a 500.
 */
export async function POST(req: Request) {
  const wallet = agentWallet();
  const badge = agentBadge();
  if (!wallet || !badge) {
    return Response.json(
      { error: "agent_not_set_up", message: "The AI agent isn't set up on this deployment yet: its testnet wallet or badge is missing." },
      { status: 503, headers: { "retry-after": "3600" } },
    );
  }
  const a = await apiLimit(req, "llm");
  if (!a.ok) return limited(a);
  const d = await checkLimit(ipKey(req));
  if (!d.ok) return limited(d);

  const budgetCcd = Number(process.env.AGENT_LLM_BUDGET_CCD || 10);
  const enc = new TextEncoder();
  let source = "demo:llm";
  const stream = new ReadableStream({
    async start(controller) {
      const send = (x: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(x)}\n\n`));
      try {
        const t = inProcessTools({ badge, wallet, source: () => source, onCheck: (check) => send({ type: "check", check }) });
        const run = await runAgent(t, {
          budgetCcd,
          onEvent: (e) => {
            if (e.type === "mode" && e.mode === "scripted") source = "demo:llm-scripted";
            send({ type: "agent", event: e });
          },
        });
        send({ type: "done", run: { mode: run.mode, model: run.model, offlineReason: run.offlineReason, summary: run.summary, payment: run.payment && { status: run.payment.status, paid: run.payment.paid, via: run.payment.via, priceMicroCcd: run.payment.priceMicroCcd, txHash: run.payment.txHash, explorer: run.payment.explorer, reasons: run.payment.reasons } } });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message.slice(0, 200) : "the agent run failed" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}
