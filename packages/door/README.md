# herald-door

Put Herald in front of an API route. AI agents with a Verified by Concordium badge pay per call in the fast lane; everyone else keeps your free tier. Concordium testnet only.

On npm: https://www.npmjs.com/package/herald-door

```sh
npm i herald-door
```

Or build it from the repo: `pnpm pack:door`, then `npm i ./herald-door-0.1.1.tgz`.

## Watch first, block nobody

```ts
import { heraldDoor, remoteCheckEngine } from "herald-door";

const door = heraldDoor({
  engine: remoteCheckEngine({ base: "https://useherald.vercel.app" }), // free checks only, no keys
  priceMicroCcd: 7_000_000,
  payTo: "<your testnet account>",
  mode: "log-only",
  onDecision: (d) => console.log(d.resource, d.badge, d.badgeValid),
});

app.get("/posts/:slug", door.express((req) => ({ name: `posts:${req.params.slug}`, description: "a post", produce: async () => loadPost(req.params.slug) })));
```

In log-only mode the door never blocks. It runs Herald's free checks on any badge it sees and tells you what it would have done (`x-herald-would: fast | free | refuse`).

## What's in it

- `heraldDoor(options)` with three ways in: `handle` (framework-free), `next` (App Router route) and `express`.
- Lanes: `fast` (paid), `free` (teaser on the free tier), `throttled` (429 with how to take the fast lane), `refused` (403 with the failing step), `payment_required` (402), `log`.
- `remoteCheckEngine()`: the free checks through Herald's public `/api/check`. The paid fast lane needs Herald's engine (registry, Concordium ID, x402 on Concordium); a site can get it without running Herald by sitting behind a Herald publisher door (`/api/p/<id>/...`).
- `MemoryFreeTierCounter` for a single process; pass your own `counter` for anything bigger.

Examples: [`examples/`](examples). Licence: MIT.
