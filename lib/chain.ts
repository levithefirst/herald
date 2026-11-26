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
