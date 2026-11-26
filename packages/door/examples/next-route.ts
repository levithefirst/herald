// app/api/articles/[slug]/route.ts in your Next.js app. This is the README snippet.
import { heraldDoor, type DoorEngine } from "@herald/door";

declare const heraldEngine: DoorEngine; // Herald's engine (lib/engine.ts): registry, Concordium ID, x402
declare function loadArticle(slug: string): Promise<{ title: string; body: string; firstParagraph: string } | null>;

const door = heraldDoor({
  engine: heraldEngine,
  priceMicroCcd: 7_000_000, // 7 testnet CCD buys a 15-minute pass
  payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", // your account, public
  mode: "enforce", // or "log-only" to watch before blocking anyone
  freeTier: { perHour: 3 }, // unbadged visitors keep a free tier
});

export const GET = door.next(async (_req, ctx: { params: Promise<{ slug: string }> }) => {
  const slug = (await ctx.params).slug;
  const a = await loadArticle(slug);
  if (!a) return null;
  return {
    name: `articles:${slug}`,
    description: a.title,
    produce: async () => ({ title: a.title, text: a.body }),
    teaser: async () => ({ title: a.title, teaser: a.firstParagraph }),
  };
});
