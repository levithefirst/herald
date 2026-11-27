import { timingSafeEqual } from "node:crypto";
import { grpc, latestFinalized, balanceMicroCcd } from "@/lib/chain";
import { createIdpSource } from "@/lib/identity";
import { registry, driftCheck } from "@/lib/registry";
import { getFacilitator } from "@/lib/x402";
import { visitorSetupFromEnv } from "@/lib/visitor-setup";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const token = process.env.HERALD_ADMIN_TOKEN;
  const got = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!token || got.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(token));
}

async function t<T>(name: string, fn: () => Promise<T>) {
  const start = Date.now();
  try {
    return { name, ok: true, ms: Date.now() - start, value: await fn() };
  } catch (e) {
    return { name, ok: false, ms: Date.now() - start, error: e instanceof Error ? e.message.slice(0, 200) : "unknown" };
  }
}

/**
 * Runs every gRPC-dependent check inside the deployment (the Claude sandbox can't reach port 20000).
 *   curl -H "authorization: Bearer $HERALD_ADMIN_TOKEN" https://<herald>/api/admin/selftest
 * Public data only in the output: addresses, heights, IdP names, balances.
 */
async function handleGET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const setup = visitorSetupFromEnv();
  const results = await Promise.all([
    t("registry tools/list drift", async () => driftCheck(await registry().listTools())),
    t("registry contract_info", () => registry().contractInfo()),
    t("grpc latest finalized block", () => latestFinalized(grpc())),
    t("grpc identity providers", async () => {
      const out: string[] = [];
      for await (const ip of grpc().getIdentityProviders()) out.push(`${ip.ipIdentity}: ${ip.ipDescription.name}`);
      return out;
    }),
    t("identity of the badged visitor", async () => (setup.wallets.badged ? createIdpSource(() => grpc()).lookup(setup.wallets.badged.address.address) : "VISITOR_BADGED wallet not set")),
    t("facilitator configured", async () => {
      const f = getFacilitator();
      return f ? f.getSupported() : "FACILITATOR_SPONSOR_WALLET_EXPORT not set";
    }),
    t("balances (CCD)", async () => {
      const out: Record<string, number | string> = {};
      const addrs: Record<string, string | undefined> = {
        sponsor: process.env.FACILITATOR_SPONSOR_ADDRESS,
        badged: setup.wallets.badged?.address.address,
        stranger: setup.wallets.stranger?.address.address,
        payTo: process.env.HERALD_PAYTO_ADDRESS,
      };
      for (const [k, a] of Object.entries(addrs)) out[k] = a ? Number(await balanceMicroCcd(a)) / 1e6 : "not set";
      return out;
    }),
  ]);
  return Response.json({ ok: results.every((r) => r.ok), results }, { headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/admin/selftest");
