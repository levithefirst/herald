import { runAgent } from "@/lib/llmagent";
import { providersFromEnv } from "@/lib/llmproviders";
import { agentBadge, agentWallet, inProcessTools } from "@/lib/agentsetup";
import { apiLimit, checkLimit, ipKey, limited } from "@/lib/ratelimit";
import { withJsonErrors } from "@/lib/jsonerrors";
import { acquireWalletLock, BUSY_MESSAGE } from "@/lib/walletlock";
import { demoPassKeeper } from "@/lib/demopass";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const json = (status: number, error: string, message: string) => Response.json({ error, message }, { status, headers: { "cache-control": "no-store" } });

/**
 * The "Real AI agent" on /door, streamed as server-sent events. The label (LIVE or SCRIPTED) is decided after the
 * first model call and never changes mid-run. Every failure is JSON or a final `{type:"error"}` event, never a 500.
 */
async function handlePOST(req: Request) {
  try {
    const wallet = agentWallet();
    const badge = agentBadge();
    if (!wallet || !badge) return json(503, "agent_not_set_up", "The AI agent isn't set up on this deployment yet: its testnet wallet or badge is missing.");
    const a = await apiLimit(req, "llm");
    if (!a.ok) return limited(a);
    const d = await checkLimit(ipKey(req));
    if (!d.ok) return limited(d);

    // One run per agent wallet: an overlapping run would sign with the same nonce (preflight_nonce_mismatch).
    const release = await acquireWalletLock(wallet.address.address, { signal: req.signal });
    if (!release) return json(409, "wallet_busy", req.signal.aborted ? "The run was cancelled before it started. Nothing was paid." : BUSY_MESSAGE);
    // The client going away (closed tab, cut-off request) stops the run before any further quote or payment.
    const ac = new AbortController();
    req.signal.addEventListener("abort", () => ac.abort(), { once: true });

    const budgetCcd = Number(process.env.AGENT_LLM_BUDGET_CCD || 10);
    const { providers, noProviderReason } = providersFromEnv();
    const enc = new TextEncoder();
    let source = "demo:llm-live";
    const stream = new ReadableStream({
      cancel() {
        ac.abort();
      },
      async start(controller) {
        const send = (x: unknown) => {
          if (ac.signal.aborted) return;
          try {
            controller.enqueue(enc.encode(`data: ${JSON.stringify(x)}\n\n`));
          } catch {
            ac.abort();
          }
        };
        try {
          // The pass the agent's last payment bought is kept server-side, so a second run in 15 minutes doesn't pay again.
          const t = { ...inProcessTools({ badge, wallet, source: () => source, onCheck: (check) => send({ type: "check", check }) }), passKeeper: demoPassKeeper("agent-llm") };
          const run = await runAgent(t, {
            budgetCcd,
            providers,
            noProviderReason,
            signal: ac.signal,
            onEvent: (e) => {
              if (e.type === "mode") source = e.mode === "live" ? "demo:llm-live" : "demo:llm-scripted";
              send({ type: "agent", event: e });
            },
          });
          send({
            type: "done",
            run: {
              mode: run.mode,
              outcome: run.outcome,
              provider: run.provider,
              offlineReason: run.offlineReason,
              summary: run.summary,
              error: run.error,
              payment: run.payment && { status: run.payment.status, paid: run.payment.paid, via: run.payment.via, priceMicroCcd: run.payment.priceMicroCcd, txHash: run.payment.txHash, explorer: run.payment.explorer, reasons: run.payment.reasons },
            },
          });
        } catch {
          send({ type: "error", message: "The agent run stopped unexpectedly. Nothing was charged twice; try again in a minute." });
        } finally {
          await release();
          try {
            controller.close();
          } catch {}
        }
      },
    });
    return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
  } catch {
    return json(503, "agent_unavailable", "The AI agent couldn't start right now. Try again in a minute.");
  }
}

export const POST = withJsonErrors(handlePOST, "/api/demo/llm");
