/**
 * Build-time registry check (runs as `prebuild`): contract_info on testnet must name a registry in TRUSTED_REGISTRIES.
 * A different registry fails the build. A network error only warns, so a registry outage can't block a deploy
 * (the running door fails closed on its own and /api/health reports it).
 */
import { RegistryClient } from "../lib/registry";
import { parseTrustedRegistries } from "../lib/config";

async function main() {
  const trusted = parseTrustedRegistries(process.env.TRUSTED_REGISTRIES || "12802,0");
  try {
    const ci = await new RegistryClient({ mcpUrl: process.env.REGISTRY_MCP_URL || undefined, timeoutMs: 10_000 }).contractInfo();
    const r = { index: BigInt(ci.cis8004_contract.index), subindex: BigInt(ci.cis8004_contract.subindex) };
    if (ci.network !== "testnet" || !trusted.some((t) => t.index === r.index && t.subindex === r.subindex)) {
      console.error(`check-registry: contract_info says ${ci.network} <${r.index},${r.subindex}>, which is not in TRUSTED_REGISTRIES. Refusing to build.`);
      process.exit(1);
    }
    console.log(`check-registry: testnet CIS-8004 registry <${r.index},${r.subindex}> is trusted`);
  } catch (e) {
    console.warn(`check-registry: WARNING, couldn't read contract_info (${e instanceof Error ? e.message : e}). Building anyway.`);
  }
}
main();
