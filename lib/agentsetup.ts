/** Wires the LLM agent to this deployment (in-process door) or to a remote Herald (HTTP). */
import { articles } from "./articles";
import { canonicalUrl } from "./crawl";
import { localKnock } from "./localdoor";
import { httpTransport, type Transport } from "./visitor";
import { loadWallet, type LoadedWallet } from "./wallet";
import { priceAsset, priceMicroCcd } from "./x402";
import type { AgentTools } from "./llmagent";
import type { Check } from "./badge";

export function agentWallet(): LoadedWallet | undefined {
  try {
    return loadWallet("AGENT_LLM") ?? loadWallet("HERALD_AGENT");
  } catch {
    return undefined;
  }
}

export function agentBadge(): string | undefined {
  return process.env.AGENT_LLM_BADGE || process.env.HERALD_AGENT_BADGE || undefined;
}

export function inProcessTools(o: { badge: string; wallet: LoadedWallet; source: () => string; onCheck?: (c: Check) => void | Promise<void> }): AgentTools {
  return {
    badge: o.badge,
    wallet: o.wallet,
    readIndex: async () => ({
      price: { amountMicroCcd: priceMicroCcd(), asset: priceAsset() },
      articles: articles().map((a) => ({ slug: a.slug, title: a.title, summary: a.summary, url: canonicalUrl(a.slug) })),
    }),
    door: (slug): Transport => async (headers) => localKnock(`/api/crawl/${slug}`, headers, { source: o.source(), ip: "agent-llm", onCheck: o.onCheck }),
  };
}

export function httpTools(base: string, badge: string, wallet: LoadedWallet): AgentTools {
  const b = base.replace(/\/$/, "");
  return {
    badge,
    wallet,
    readIndex: async () => (await (await fetch(`${b}/api/crawl`)).json()) as Awaited<ReturnType<AgentTools["readIndex"]>>,
    door: (slug) => httpTransport(`${b}/api/crawl/${slug}`),
  };
}
