/** gRPC access to Concordium testnet. Node runtime only (never Edge). */
import { credentials } from "@grpc/grpc-js";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { AccountAddress, CcdAmount } from "@concordium/web-sdk";

let client: ConcordiumGRPCNodeClient | undefined;

export function grpcTarget() {
  return {
    host: process.env.CONCORDIUM_GRPC_HOST || "grpc.testnet.concordium.com",
    port: Number(process.env.CONCORDIUM_GRPC_PORT || 20000),
  };
}

export function grpc(): ConcordiumGRPCNodeClient {
  if (!client) {
    const { host, port } = grpcTarget();
    client = new ConcordiumGRPCNodeClient(host, port, credentials.createSsl(), { timeout: 15_000 });
  }
  return client;
}

/** Latest finalized block, the "today's headline" source. */
export async function latestFinalized(c: ConcordiumGRPCNodeClient = grpc()) {
  const cs = await c.getConsensusStatus();
  return {
    height: cs.lastFinalizedBlockHeight.toString(),
    hash: cs.lastFinalizedBlock.toString(),
    time: cs.lastFinalizedTime ? new Date(cs.lastFinalizedTime).toISOString() : null,
  };
}

export async function balanceMicroCcd(address: string, c: ConcordiumGRPCNodeClient = grpc()): Promise<bigint> {
  const { AccountAddress } = await import("@concordium/web-sdk");
  const info = await c.getAccountInfo(AccountAddress.fromBase58(address));
  return info.accountAvailableBalance.microCcdAmount;
}

export interface SettleFactsResult {
  senderCostMicroCcd: string | null;
  sponsor: string | null;
  sponsorCostMicroCcd: string | null;
}

/**
 * Fee facts from a finalized block item summary. In @concordium/web-sdk 12, `sponsor.cost` is a `CcdAmount.Type`
 * whose `toString()` gives CCD as a decimal ("4.997954"), not microCCD; reading that as microCCD made every
 * receipt say "0.00 CCD". `sponsor.sponsor` is an `AccountAddress.Type`. Anything unreadable is null, never zero.
 */
export function factsFromSummary(summary: unknown): SettleFactsResult {
  const s = summary as { cost?: unknown; sponsor?: { sponsor?: unknown; cost?: unknown } };
  const micro = (v: unknown): string | null => {
    if (typeof v === "bigint") return v.toString();
    if (v && typeof v === "object" && "microCcdAmount" in v) {
      try {
        return CcdAmount.toMicroCcd(v as CcdAmount.Type).toString();
      } catch {
        return null;
      }
    }
    return null;
  };
  const addr = (v: unknown): string | null => {
    if (!v || typeof v !== "object") return null;
    try {
      return AccountAddress.toBase58(v as AccountAddress.Type);
    } catch {
      return null;
    }
  };
  return { senderCostMicroCcd: micro(s.cost), sponsor: addr(s.sponsor?.sponsor), sponsorCostMicroCcd: micro(s.sponsor?.cost) };
}

/** Who paid the fee of a finalized transaction. Waits a few seconds for finalization; null if it isn't final yet. */
export async function settleFacts(txHash: string, c: ConcordiumGRPCNodeClient = grpc(), o: { attempts?: number; delayMs?: number } = {}): Promise<SettleFactsResult | null> {
  const { TransactionHash } = await import("@concordium/web-sdk");
  const attempts = o.attempts ?? 4;
  for (let i = 0; i < attempts; i++) {
    const st = await c.getBlockItemStatus(TransactionHash.fromHexString(txHash));
    if (st.status === "finalized") return factsFromSummary(st.outcome.summary);
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, o.delayMs ?? 1500));
  }
  return null;
}
