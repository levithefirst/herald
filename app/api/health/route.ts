import { counterBackend } from "@/lib/counters";
import { NextResponse } from "next/server";
import { registry } from "@/lib/registry";
import { grpc, latestFinalized, balanceMicroCcd } from "@/lib/chain";
import { config, TESTNET_REGISTRY } from "@/lib/config";
import { pricing } from "@/lib/pricing";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function step<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 160) : "unknown" };
  }
}

/** MCP healthz + contract_info + gRPC block height + facilitator sponsor balance. Public data only. */
async function handleGET() {
  const cfg = config();
  const r = registry();
  const [mcp, contract, chain, sponsor] = await Promise.all([
    step(() => r.healthz()),
    step(async () => {
      const ci = await r.contractInfo();
      const matches = BigInt(ci.cis8004_contract.index) === TESTNET_REGISTRY.index && BigInt(ci.cis8004_contract.subindex) === TESTNET_REGISTRY.subindex;
      const trusted = cfg.trustedRegistries.some((t) => t.index === BigInt(ci.cis8004_contract.index) && t.subindex === BigInt(ci.cis8004_contract.subindex));
      return { network: ci.network, registry: `<${ci.cis8004_contract.index},${ci.cis8004_contract.subindex}>`, matchesExpected: matches, inTrustedList: trusted };
    }),
    step(() => latestFinalized(grpc())),
    step(async () => {
      if (!cfg.FACILITATOR_SPONSOR_ADDRESS) throw new Error("FACILITATOR_SPONSOR_ADDRESS not set");
      const micro = await balanceMicroCcd(cfg.FACILITATOR_SPONSOR_ADDRESS);
      return { address: cfg.FACILITATOR_SPONSOR_ADDRESS, balanceCcd: Number(micro) / 1e6 };
    }),
  ]);
  const price = pricing();
  // The free tier and rate limits count in Neon; memory means each isolate counts on its own, so the cap leaks.
  const countersCheck = () => {
    const c = counterBackend();
    const ok = !c.configured || c.fallbacks === 0;
    return { ok, ...c, ...(ok ? {} : { warning: "The window counter fell back to memory on this instance, so the free-tier cap isn't shared. See lastError." }) };
  };
  const ok = mcp.ok && mcp.value === true && contract.ok && contract.value.matchesExpected && chain.ok && price.ok;
  return NextResponse.json({ ok, network: cfg.CONCORDIUM_NETWORK, checks: { registryMcp: mcp, contractInfo: contract, grpc: chain, sponsor, price: { ok: price.ok, display: price.display, error: price.error ?? null, pass: price.pass }, counters: countersCheck() } }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/health");
