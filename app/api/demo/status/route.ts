import { visitorSetupFromEnv } from "@/lib/visitor-setup";
import { plan, VISITORS } from "@/lib/visitor";
import { balanceMicroCcd } from "@/lib/chain";
import { receipts } from "@/lib/receipts";
import { getFacilitator } from "@/lib/x402";
import { agentBadge, agentWallet } from "@/lib/agentsetup";
import { providersFromEnv } from "@/lib/llmproviders";
import { withJsonErrors } from "@/lib/jsonerrors";
import { demoPassKeeper } from "@/lib/demopass";
import { pricing } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Which visitors are ready, plus the badged visitor's and the sponsor's balances (public data). */
async function handleGET() {
  const setup = visitorSetupFromEnv();
  const ready = Object.fromEntries(VISITORS.map((v) => [v, plan(v, setup).missing]));
  let facilitator = false;
  try {
    facilitator = !!getFacilitator();
  } catch {
    facilitator = false;
  }
  const bal = async (a?: string) => {
    if (!a) return null;
    try {
      return Number(await balanceMicroCcd(a)) / 1e6;
    } catch {
      return null;
    }
  };
  const [badged, sponsor] = await Promise.all([bal(setup.wallets.badged?.address.address), bal(process.env.FACILITATOR_SPONSOR_ADDRESS)]);
  // Whether a live pass is stored, so "Run live" can say it won't pay again.
  const hasPass = async (k: string) => !!(await demoPassKeeper(k).get().catch(() => null));
  const [passBadged, passLlm] = await Promise.all([hasPass("badged"), hasPass("agent-llm")]);
  return Response.json(
    { missing: ready, agent: { ready: !!agentWallet() && !!agentBadge(), liveModel: providersFromEnv().providers.length > 0 }, facilitator, payTo: !!process.env.HERALD_PAYTO_ADDRESS, balances: { badgedCcd: badged, sponsorCcd: sponsor }, receiptsPersisted: receipts().persisted, price: pricing().display, passes: { badged: passBadged, llm: passLlm } },
    { headers: { "cache-control": "no-store" } },
  );
}

export const GET = withJsonErrors(handleGET, "/api/demo/status");
