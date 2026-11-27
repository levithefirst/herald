import { articles } from "@/lib/articles";
import { canonicalUrl, PUBLISHER, publisherPayTo } from "@/lib/crawl";
import { pricing } from "@/lib/pricing";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";

/** The Dispatch's index: free for everyone. Full articles sit behind the door at /api/crawl/{slug}. */
function handleGET() {
  return Response.json(
    {
      publisher: PUBLISHER,
      about: "My own dev log, run as a publisher so you can try the door. It's not a customer. Badged agents pay in the fast lane; everyone else gets the free tier.",
      alsoAt: "/api/p/dispatch/{slug} (the same door through the publisher proxy)",
      price: { amountAtomic: pricing().atomic, asset: pricing().asset, display: pricing().display, pass: `${pricing().pass.minutes} minutes, up to ${pricing().pass.maxUses} articles`, perArticleAtFullUse: pricing().perRequestDisplay, payTo: publisherPayTo() || null },
      articles: articles().map((a) => ({ slug: a.slug, title: a.title, date: a.date, summary: a.summary, wordCount: a.wordCount, url: canonicalUrl(a.slug) })),
    },
    { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=60" } },
  );
}

export const GET = withJsonErrors(handleGET, "/api/crawl");
