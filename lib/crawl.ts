/**
 * The Herald Dispatch: my own dev log, run as a publisher so you can try the door. It's not a customer.
 * It charges AI crawlers per article, built on @herald/door.
 * This is the same code the README snippet shows.
 */
import { heraldDoor, type Decision, type Mode, type Resource } from "@herald/door";
import { bumpCounter, hashKey, hitWindow } from "./counters";
import { article, type Article } from "./articles";
import { heraldEngine } from "./engine";
import { priceAsset, priceMicroCcd } from "./x402";
import type { Check } from "./badge";

export const PUBLISHER = "The Herald Dispatch";

export function canonicalUrl(slug: string) {
  const base = (process.env.HERALD_PUBLIC_URL || "https://useherald.vercel.app").replace(/\/$/, "");
  return `${base}/api/crawl/${slug}`;
}

export function articleResource(a: Article): Resource {
  return {
    name: `crawl:${a.slug}`,
    description: `${PUBLISHER}: "${a.title}" (${a.wordCount} words)`,
    produce: async () => ({ publisher: PUBLISHER, slug: a.slug, title: a.title, date: a.date, wordCount: a.wordCount, canonicalUrl: canonicalUrl(a.slug), text: a.body }),
    teaser: async () => ({
      publisher: PUBLISHER,
      slug: a.slug,
      title: a.title,
      date: a.date,
      wordCount: a.wordCount,
      canonicalUrl: canonicalUrl(a.slug),
      teaser: a.paragraphs[0] ?? "",
      fullText: "Badged agents get the full article in the fast lane. See /crawl.",
    }),
  };
}

export function publisherPayTo(): string {
  return process.env.HERALD_PUBLISHER_PAYTO_ADDRESS || process.env.HERALD_PAYTO_ADDRESS || "";
}

/** The door in front of /api/crawl/[slug]. */
export function doorMode(): Mode {
  return process.env.HERALD_DOOR_MODE === "log-only" ? "log-only" : "enforce";
}

export function freeTierPerHour(): number {
  const n = Number(process.env.HERALD_FREE_TIER_PER_HOUR ?? 3);
  return Number.isFinite(n) && n >= 0 ? n : 3;
}

/** Every decision on the Dispatch is counted (no IPs) for the "share of traffic with a valid badge" report. */
export async function countDecision(d: Decision) {
  // A badge-less 403 comes from the engine, which already counted it (lib/door.ts writeOrCount).
  if (d.lane === "refused" && d.badge === null && d.badgeValid === null) return;
  const verdict = d.badgeValid === null ? "no_badge" : d.badgeValid ? "valid_badge" : "invalid_badge";
  await bumpCounter("crawl", d.lane, verdict);
}

export function crawlDoor(opts: { source?: string; onCheck?: (c: Check) => void | Promise<void>; mode?: Mode } = {}) {
  return heraldDoor({
    engine: heraldEngine({ onCheck: opts.onCheck }),
    priceMicroCcd: priceMicroCcd(),
    asset: priceAsset(),
    payTo: publisherPayTo(),
    mode: opts.mode ?? doorMode(),
    freeTier: { perHour: freeTierPerHour(), counter: { hit: (key, windowMs) => hitWindow(hashKey("free", key), windowMs) } },
    onDecision: countDecision,
    source: opts.source ?? "api",
  });
}

export function resolveArticle(slug: string): Resource | null {
  const a = article(slug);
  return a ? articleResource(a) : null;
}
