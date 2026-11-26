// The same door as Express middleware.
import { heraldDoor, type DoorEngine } from "@herald/door";

declare const heraldEngine: DoorEngine;
declare const app: { get(path: string, handler: (req: never, res: never, next: never) => unknown): void };
declare function loadArticle(slug: string): { title: string; body: string } | null;

const door = heraldDoor({ engine: heraldEngine, priceMicroCcd: 7_000_000, payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", mode: "log-only" });

app.get(
  "/articles/:slug",
  door.express((req) => {
    const slug = String((req as unknown as { params: { slug: string } }).params.slug);
    const a = loadArticle(slug);
    return a ? { name: `articles:${slug}`, description: a.title, produce: async () => a } : null;
  }),
);
