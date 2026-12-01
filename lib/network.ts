/**
 * Network profiles. Testnet is the only one Herald runs on. The mainnet profile is written down so the switch is a
 * reviewed change, not a scramble, but it stays off: `networkProfile` refuses mainnet unless HERALD_MAINNET_ENABLED
 * is true and a funded sponsor is configured, and `loadConfig` still refuses to boot on it in this build.
 * Mainnet registry addresses were read with contract_info (network: mainnet) on 27 Nov 2026:
 * docs/evidence/mainnet-registry-2026-11-27.md.
 */
export interface NetworkProfile {
  name: "testnet" | "mainnet";
  chain: string;
  registry: { index: bigint; subindex: bigint };
  cis8: { index: bigint; subindex: bigint };
  explorer: string;
  walletProxy: string;
  grpcHost: string;
}

export const TESTNET: NetworkProfile = {
  name: "testnet",
  chain: "ccd:4221332d34e1694168c2a0c0b3fd0f27",
  registry: { index: 12802n, subindex: 0n },
  cis8: { index: 12801n, subindex: 0n },
  explorer: "https://ccdexplorer.io/testnet",
  walletProxy: "https://wallet-proxy.testnet.concordium.com",
  grpcHost: "grpc.testnet.concordium.com",
};

export const MAINNET: NetworkProfile = {
  name: "mainnet",
  chain: "ccd:9dd9ca4d19e9393877d2c44b70f89acb",
  registry: { index: 10082n, subindex: 0n },
  cis8: { index: 10081n, subindex: 0n },
  explorer: "https://ccdexplorer.io/mainnet",
  walletProxy: "https://wallet-proxy.mainnet.concordium.software",
  grpcHost: "grpc.mainnet.concordium.software",
};

/** What mainnet needs before it may even be selected: the flag, and a sponsor that's configured and funded. */
export function mainnetBlockers(env: Record<string, string | undefined>): string[] {
  const b: string[] = [];
  if (env.HERALD_MAINNET_ENABLED !== "true") b.push("HERALD_MAINNET_ENABLED is not true (it stays off)");
  if (!env.FACILITATOR_SPONSOR_ADDRESS) b.push("no FACILITATOR_SPONSOR_ADDRESS");
  if (!env.FACILITATOR_SPONSOR_WALLET_EXPORT && !env.FACILITATOR_SPONSOR_WALLET_EXPORT_B64) b.push("no sponsor wallet export");
  const budget = Number(env.HERALD_SPONSOR_FUNDED_CCD);
  if (!Number.isFinite(budget) || budget <= 0) b.push("HERALD_SPONSOR_FUNDED_CCD (the CCD the sponsor was funded with) is not set");
  return b;
}

/** Picks the profile from HERALD_NETWORK. Unset or "testnet" is testnet. Anything else must pass every check. */
export function networkProfile(env: Record<string, string | undefined> = process.env): NetworkProfile {
  const n = (env.HERALD_NETWORK ?? "testnet").trim().toLowerCase();
  if (n === "" || n === "testnet") return TESTNET;
  if (n !== "mainnet") throw new Error(`HERALD_NETWORK must be testnet or mainnet, not ${n}`);
  const blockers = mainnetBlockers(env);
  if (blockers.length) throw new Error(`Refusing mainnet: ${blockers.join("; ")}.`);
  return MAINNET;
}
