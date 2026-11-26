/**
 * The resource behind the door: "today's headline", the latest finalized Concordium testnet block.
 * Live data that costs nothing to produce. Falls back to the registry's network_status if gRPC is unreachable,
 * and says which source it used.
 */
import { latestFinalized } from "./chain";
import { registry } from "./registry";

export interface Headline {
  title: string;
  date: string;
  fact: string;
  block: { height: string; hash: string; time: string | null };
  source: "grpc.testnet.concordium.com" | "agent-registry network_status";
}

export async function todaysHeadline(): Promise<Headline> {
  const date = new Date().toISOString().slice(0, 10);
  try {
    const b = await latestFinalized();
    return {
      title: "Today's headline",
      date,
      fact: `Concordium testnet finalized block ${b.height}${b.time ? ` at ${b.time}` : ""}.`,
      block: b,
      source: "grpc.testnet.concordium.com",
    };
  } catch {
    const s = await registry().networkStatus();
    return {
      title: "Today's headline",
      date,
      fact: `Concordium testnet is at block ${s.latest_block_height}.`,
      block: { height: String(s.latest_block_height), hash: s.latest_block_hash, time: null },
      source: "agent-registry network_status",
    };
  }
}

export const RESOURCES: Record<string, { description: string; produce: () => Promise<unknown> }> = {
  headline: { description: "Today's headline: the latest finalized Concordium testnet block", produce: todaysHeadline },
};
