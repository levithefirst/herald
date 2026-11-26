/** gRPC access to Concordium testnet. Node runtime only (never Edge). */
import { credentials } from "@grpc/grpc-js";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";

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

/** Who paid the fee of a finalized transaction: sender cost and sponsor cost, from the block item summary. */
export async function settleFacts(txHash: string, c: ConcordiumGRPCNodeClient = grpc()) {
  const { TransactionHash } = await import("@concordium/web-sdk");
  const st = await c.getBlockItemStatus(TransactionHash.fromHexString(txHash));
  if (st.status !== "finalized") return null;
  const s = st.outcome.summary as unknown as { cost?: bigint; sponsor?: { sponsor: { address: string }; cost: bigint } };
  return {
    senderCostMicroCcd: s.cost !== undefined ? s.cost.toString() : null,
    sponsor: s.sponsor?.sponsor?.address ?? null,
    sponsorCostMicroCcd: s.sponsor?.cost !== undefined ? s.sponsor.cost.toString() : null,
  };
}
