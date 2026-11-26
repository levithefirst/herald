/**
 * The Herald Dispatch: a tiny publisher that charges AI crawlers per article, built on @herald/door.
 * This is the same code the README snippet shows.
 */
import { heraldDoor, type Resource } from "@herald/door";
import { article, type Article } from "./articles";
import { heraldEngine } from "./engine";
import { priceMicroCcd } from "./x402";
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
export function crawlDoor(opts: { source?: string; onCheck?: (c: Check) => void | Promise<void> } = {}) {
  return heraldDoor({
    engine: heraldEngine({ onCheck: opts.onCheck }),
    priceMicroCcd: priceMicroCcd(),
    payTo: publisherPayTo(),
    source: opts.source ?? "api",
  });
}

export function resolveArticle(slug: string): Resource | null {
  const a = article(slug);
  return a ? articleResource(a) : null;
}
