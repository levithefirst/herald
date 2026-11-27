// Paste into your own Express server: watch which agents carry a valid badge, block nobody.
import { heraldDoor, remoteCheckEngine } from "@herald/door";

declare const app: { get(path: string, handler: (req: never, res: never, next: never) => unknown): void };
declare function loadPost(slug: string): { title: string; body: string } | null;

const door = heraldDoor({
  engine: remoteCheckEngine({ base: "https://useherald.vercel.app" }), // free checks only, no keys
  priceMicroCcd: 7_000_000,
  payTo: "<your testnet account>",
  mode: "log-only", // never blocks; switch to a Herald publisher door when you want to charge
  onDecision: (d) => console.log(`[herald] ${d.resource} badge=${d.badge ?? "none"} valid=${d.badgeValid}`),
});

app.get("/posts/:slug", door.express((req) => {
  const slug = String((req as unknown as { params: { slug: string } }).params.slug);
  const p = loadPost(slug);
  return p ? { name: `posts:${slug}`, description: p.title, produce: async () => p } : null;
}));
