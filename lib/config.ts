import { z } from "zod";
import { networkProfile } from "./network";

/** Concordium testnet genesis-derived chain id (CAIP-2). Mainnet is documented in docs/GO-LIVE.md only. */
export const TESTNET_CHAIN = "ccd:4221332d34e1694168c2a0c0b3fd0f27" as const;
/** CIS-8004 Agent Registry on testnet, confirmed with contract_info on 26 Nov 2026. */
export const TESTNET_REGISTRY = { index: 12802n, subindex: 0n } as const;
export const TESTNET_CIS8 = { index: 12801n, subindex: 0n } as const;
export const BADGE_EXTENSION_URI = "https://docs.concordium.com/a2a-extensions/concordium-badge/v1";

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const EnvSchema = z.object({
  CONCORDIUM_NETWORK: z.literal("testnet", {
    error: "Herald only runs on Concordium testnet. Set CONCORDIUM_NETWORK=testnet. Mainnet is a documented switch in docs/GO-LIVE.md.",
  }),
  CONCORDIUM_GRPC_HOST: z.string().default("grpc.testnet.concordium.com"),
  CONCORDIUM_GRPC_PORT: z.coerce.number().int().positive().default(20000),
  REGISTRY_MCP_URL: z.string().url().default("https://agent-registry-mcp.concordium.com/mcp"),
  REGISTRY_REST_URL: z.string().url().default("https://agent-registry-mcp.concordium.com"),
  TRUSTED_REGISTRIES: z.string().default("12802,0"),
  HERALD_PUBLIC_URL: optionalString,
  HERALD_BADGE: optionalString,
  HERALD_PAYTO_ADDRESS: optionalString,
  HERALD_PRICE_MICROCCD: z.coerce.bigint().positive().default(7_000_000n),
  FACILITATOR_SPONSOR_ADDRESS: optionalString,
  FACILITATOR_FALLBACK_URL: optionalString,
  VISITOR_BADGED_BADGE: optionalString,
  VISITOR_REVOKED_BADGE: optionalString,
  DATABASE_URL: optionalString,
  NEXT_PUBLIC_EXPLORER_BASE: z.string().url().default("https://ccdexplorer.io/testnet"),
});

export type HeraldConfig = z.infer<typeof EnvSchema> & {
  trustedRegistries: { index: bigint; subindex: bigint }[];
  chain: typeof TESTNET_CHAIN;
};

/** Parses "12802,0;123,0" into contract addresses. */
export function parseTrustedRegistries(value: string): { index: bigint; subindex: bigint }[] {
  return value
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [i, s] = pair.split(",").map((x) => x.trim());
      if (!i || !/^\d+$/.test(i) || (s !== undefined && !/^\d+$/.test(s))) {
        throw new Error(`TRUSTED_REGISTRIES entry "${pair}" is not "index,subindex"`);
      }
      return { index: BigInt(i), subindex: BigInt(s ?? "0") };
    });
}

export function loadConfig(env: Record<string, string | undefined> = process.env): HeraldConfig {
  // The mainnet profile exists (lib/network.ts) but this build never boots on it, even with every check passing.
  if ((env.HERALD_NETWORK ?? "testnet").trim().toLowerCase() === "mainnet") {
    networkProfile(env); // names what's missing first
    throw new Error("Herald config refused: mainnet is written down but switched off in this build. See docs/GO-LIVE.md.");
  }
  const parsed = EnvSchema.safeParse({ CONCORDIUM_NETWORK: "testnet", ...stripEmpty(env) });
  if (!parsed.success) {
    // Only variable names and messages, never values.
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Herald config refused: ${msg}`);
  }
  const trustedRegistries = parseTrustedRegistries(parsed.data.TRUSTED_REGISTRIES);
  return { ...parsed.data, trustedRegistries, chain: TESTNET_CHAIN };
}

function stripEmpty(env: Record<string, string | undefined>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (v !== undefined && v !== "") out[k] = v;
  return out;
}

let cached: HeraldConfig | undefined;
export function config(): HeraldConfig {
  cached ??= loadConfig();
  return cached;
}

/** Names of secret env vars. Code refers to them by name only. */
export const SECRET_ENV_NAMES = [
  "FACILITATOR_SPONSOR_WALLET_EXPORT",
  "FACILITATOR_SPONSOR_WALLET_EXPORT_B64",
  "VISITOR_BADGED_WALLET_EXPORT",
  "VISITOR_BADGED_WALLET_EXPORT_B64",
  "VISITOR_REVOKED_WALLET_EXPORT",
  "VISITOR_REVOKED_WALLET_EXPORT_B64",
  "VISITOR_STRANGER_WALLET_EXPORT",
  "VISITOR_STRANGER_WALLET_EXPORT_B64",
  "HERALD_OWNER_WALLET_EXPORT",
  "HERALD_OWNER_WALLET_EXPORT_B64",
  "HERALD_ADMIN_TOKEN",
  "DATABASE_URL",
] as const;
