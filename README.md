# Herald

**Herald is the doorman for AI agents: a real person, over 18, birthday never shown, stands behind the agent at your door, then the agent pays. Testnet only for now.**

**The video** (under 3 minutes): <!-- VIDEO_URL -->https://youtu.be/VX0UaUnwRvk<!-- /VIDEO_URL -->.

**Verify in 30 seconds, no wallet:** `tx=$(curl -s https://useherald.vercel.app/api/demo/last | grep -o '"txHash":"[0-9a-f]\{64\}"' | head -1 | cut -d'"' -f4); curl -s https://wallet-proxy.testnet.concordium.com/v0/submissionStatus/$tx | grep -q '"outcome":"success"' && echo "PASS: $tx settled on testnet" || echo FAIL` (takes the paid admission Herald shows, asks Concordium's public testnet proxy, not Herald, and prints PASS or FAIL; FAIL means it could not be confirmed, for any reason).

![paid admissions on testnet](https://useherald.vercel.app/api/paid-admissions.svg) counted live from Herald's own receipts: distinct settlement transactions of admitted receipts, the same number as the homepage and as `paidAdmissions` in [/api/stats](https://useherald.vercel.app/api/stats).

| What | Status |
|---|---|
| **Real** | All 11 checks run against the live Agent Registry and chain, the 7 CCD payment settles on Concordium testnet with the fee sponsored, and a real wallet has registered and proved a badge. |
| **Testnet only** | Every CCD, badge and identity here is testnet, the live test is paid by Herald's demo wallet, and nothing is on mainnet. Not audited. |
| **Not built yet** | Mainnet, any outside publisher or user (none yet), any income for Herald (it earns 0), and a pass tied to whoever presents it (a pass is a ticket anyone holding it can use). |

<p align="center"><img src="public/brand/herald-lockup.svg" alt="Herald" height="64"></p>

**Run the paid path now, no wallet:** [useherald.vercel.app/door](https://useherald.vercel.app/door). Press **Run live test** for the whole paid path in one click (badge check, 402, a signed sponsored 7 CCD transfer, access), or the visitor buttons; no wallet needed. Only the Badged visitor pays. Testnet only for now.

## Check it in 2 minutes

No wallet needed for this table. Base URL: `https://useherald.vercel.app`.

| Claim | Link | Expected result |
|---|---|---|
| The free check reads a badge from the chain | [/api/check/JyP9YVUwEXJHHMVD1FZNJ](https://useherald.vercel.app/api/check/JyP9YVUwEXJHHMVD1FZNJ) | JSON with `"verdict":"pass"` and steps 1 to 7 all `pass`. It shows the badge is valid, not that the caller owns it. |
| The door asks for payment in plain x402 | `curl -si -H "X-Agent-Badge: JyP9YVUwEXJHHMVD1FZNJ" https://useherald.vercel.app/api/crawl/payer-binding` | `HTTP/2 402` with a `payment-required` header: 7 CCD, fee paid by Herald's sponsor. Nothing is paid. |
| A real paid admission settled on chain | [CCDExplorer, f37c09e9…](https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9) | "Sponsored Account Transaction", Success, a transfer of 7 CCD. |
| The homepage replays that run | [useherald.vercel.app](https://useherald.vercel.app/) | A stage labelled REPLAY showing ADMITTED, with a link to that transaction. |
| You can run the paid path yourself | [/door](https://useherald.vercel.app/door), press **Run live test** | The steps fill in and end in access after about ten seconds, with a new transaction link. No wallet needed: a demo wallet pays 7 testnet CCD. |
| A copied badge is stopped | [/door](https://useherald.vercel.app/door), tap **Stolen badge** | REFUSED, at "paid from the badge's own wallet: no". |
| A revoked badge is refused | [/door](https://useherald.vercel.app/door), tap **Revoked** | REFUSED, at "badge not revoked: no". |
| Every decision leaves a receipt | [/receipts](https://useherald.vercel.app/receipts) | A newest-first list with no personal data in it. |
| How the proof works, in plain words | [/prove](https://useherald.vercel.app/prove) | A page that explains the proof and links to `/register` and the demo badge. Nothing to install. |

A pass works like a ticket: bought by the badge's registered wallet, good for 15 minutes or 50 requests, and, like a ticket, usable by whoever holds it. The links to check the chain itself are in [docs/JUDGING.md](docs/JUDGING.md).

**With the Concordium Browser Wallet** (testnet, with a little testnet CCD for fees):

| Claim | Link | Expected result |
|---|---|---|
| You can register a badge of your own | [/register](https://useherald.vercel.app/register) | With the Concordium Browser Wallet on testnet: connect, sign two transactions (you pay the fee), then land on `/prove/<your badge>`. |
| Only the owner can prove it | [/prove](https://useherald.vercel.app/prove) and [/prove/JyP9YVUwEXJHHMVD1FZNJ](https://useherald.vercel.app/prove/JyP9YVUwEXJHHMVD1FZNJ) | `/prove` explains the proof. On the badge page, a wallet account that isn't the owner is told whose badge it is, and the proof request never opens. |

## Measured: five attacks, three tries each

I ran the same five attacks three times each against a naive API-key gate and against Herald's live testnet door, on 03 Dec 2026 08:32 UTC. Run it again with `pnpm attacks`; the raw results are in [docs/attacks.json](docs/attacks.json).

| Attack, tried 3 times each | Naive API-key gate: blocked | Herald on testnet: blocked |
|---|---|---|
| No badge | 3 of 3 | 3 of 3 |
| Revoked badge | 3 of 3 | 3 of 3 |
| Stolen or replayed proof | 0 of 3 | 3 of 3 |
| Fake payment | 3 of 3 | 3 of 3 |
| Badge owner mismatch | 0 of 3 | 3 of 3 |
| **All five** | **9 of 15** | **15 of 15** |

- Blocked means the attacker did not get the protected content. No attempt errored.
- The naive gate is what most APIs run today: a table of API keys, one of them revoked. It checks that the key exists and nothing else. It is a small server written for this test, in [scripts/attacks.ts](scripts/attacks.ts), so it blocks what a key check can block (no key, a revoked key, a made-up key) and lets in what it cannot tell apart (a copied key, a key used by someone who is not its owner).
- The stolen badge row uses Herald's demo runner, which signs a real testnet payment from a different wallet than the badge's. Herald refuses it and no money moves. The owner mismatch row replays the Badged agent's public proof to claim a badge owned by another account.
- Not covered: a copied pass. A pass is a ticket, so whoever holds one can use it until it expires or runs out (15 minutes or 50 requests), and it stops working if the badge is revoked.

Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier.

Built on Concordium testnet for the [Concordium Trusted Agents Hackathon](https://www.encodeclub.com/programmes/concordium-trusted-agents-hackathon). Testnet only for now.

## See it

1. **The front door:** [useherald.vercel.app](https://useherald.vercel.app/) opens on the live door, with the last real run of each visitor replaying and a live counter.
2. **Proof on a real wallet:** on 2 Dec 2026 (9:34 PM WAT) the owner registered badge `JyP9WMomMnpViYS5wqbw4` from his own Concordium Browser Wallet at [/register](https://useherald.vercel.app/register), proved at [/prove](https://useherald.vercel.app/prove) that a real person, over 18, birthday never shown, stands behind it, and was ADMITTED live. Register: [45e8b450…](https://ccdexplorer.io/testnet/transaction/45e8b450829e6985025ba08eddee1d486d6f8e5c66a5a3041f27dbdc40b81252), card link: [c6af8b72…](https://ccdexplorer.io/testnet/transaction/c6af8b7228dfb3d297ae5a20ba96238bc3fa406d233e57c364c6210ebaecde60).
3. **From a terminal:** knock on the live door with a badge and no payment, and get the raw x402 `402`:

```sh
curl -si -H "X-Agent-Badge: JyP9YVUwEXJHHMVD1FZNJ" \
  https://useherald.vercel.app/api/crawl/payer-binding
```

```text
HTTP/2 402
content-type: application/json
x-herald-lane: payment_required
payment-required: eyJ4NDAyVmVyc2lvbiI6MiwicmVzb3VyY2UiOnsidXJsIjoiaHR0cHM6Ly91c2VoZXJhbGQudmVy…

{"verdict":"payment_required","checks":[ …steps 1 to 7, all pass… ], "x402":{ … }}
```

Decode the `PAYMENT-REQUIRED` header to see the terms (captured 28 Nov 2026):

```sh
curl -s -o /dev/null -D - -H "X-Agent-Badge: JyP9YVUwEXJHHMVD1FZNJ" \
  https://useherald.vercel.app/api/crawl/payer-binding \
  | grep -i '^payment-required' | cut -d' ' -f2 | tr -d '\r' | base64 -d
```

```json
{"x402Version":2,"resource":{"url":"https://useherald.vercel.app/api/crawl/payer-binding"},
 "accepts":[{"scheme":"exact","network":"ccd:4221332d34e1694168c2a0c0b3fd0f27","amount":"7000000","asset":"CCD",
   "payTo":"4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6","maxTimeoutSeconds":300,
   "extra":{"feePayer":"3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X"}}]}
```

7 CCD to the publisher's account, the fee paid by Herald's sponsor. Nothing is signed or paid by that request.

<p align="center"><img src="docs/assets/door.gif" alt="The Herald door on a phone" width="320"></p>

## Why I built this

I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real person, over 18, birthday never shown, stands behind it, before it could pay to get in? Right now an agent is just an API key or an IP address. If it scrapes you, spams you or runs up a bill, there's nobody to go back to. Concordium already solved the hard half: every account on the chain comes from an identity that an Identity Provider checked, and Concordium ID lets the owner prove facts about it in zero knowledge. Herald asks the owner to prove, bound to the badge, that a real person, over 18, birthday never shown, stands behind the agent, without showing anything personal. It checks the agent's badge, makes it pay from the wallet its owner registered, and lets it in. You learn that someone is accountable. You never learn who.

## Who it's for

- Anyone running an API that's being scraped or spammed by anonymous agents and wants a person on the hook for each one.
- Agents that want paid access to a service without signing up for an API key first.

## How it works

```
Visitor agent (CLI script or the /door demo runner)
   │  GET /api/door/headline     X-Agent-Badge: <badge>
   ▼
Herald door (Next.js route handler, Node runtime)
   1-5  Badge check ─ hosted Agent Registry (check_badge, get_agent_wallet)
   │                 + Herald re-fetches the card and hashes it itself
   6    Linked key  ─ optional (CIS-8): no link passes ("no linked key (optional)", as in the homepage receipt);
   │                  a link to an Ethereum key must hold on chain (the AI agent's badge has one)
   7    Person      ─ a real person, over 18, birthday never shown, stands behind it: Concordium ID proof in
   │                  zero knowledge, bound to this badge, verified on chain (nothing personal shown)
   │   any fail → 403 "Refused" + human reason + receipt (no payment asked)
   8    402         ─ x402 exact, 7 CCD buys a 15-minute pass (50 requests), feePayer = Herald's sponsor
   9    Payer bind  ─ facilitator verifies the sender's signature,
   │                  then sender must equal the badge's agentWallet
   10   Settle      ─ sponsor co-signs, submits, waits for finalization
   11   Admitted    ─ resource + receipt {badge, verdict, tx hash, explorer links}
   ▼
Receipts (Neon Postgres, one table, no personal data)
```

> **x402 spec.** Step 8 is plain [x402](https://docs.x402.org/core-concepts/http-402): an HTTP `402 Payment Required` with a `PAYMENT-REQUIRED` header (version 2, [`exact` scheme](https://docs.x402.org/schemes/exact)), and the paid retry carries a `PAYMENT-SIGNATURE`. Herald adds the badge checks before it and the payer binding after it; the payment itself is standard.

Every step is written to the verdict with `pass`, `fail` or `skip`, a short label and the raw evidence (hashes, status, tx hash). Every refusal is a `403` that costs the visitor nothing.

**What the 7 CCD buys.** A pass, and a pass works like a ticket: it was bought by the badge's registered wallet, it lasts 15 minutes or 50 requests, whichever ends first, and, like a ticket, whoever holds it can use it, so keep it private. It covers one part of the site. If the badge is revoked, or its wallet changes, it stops working.

**What the free check shows.** Steps 1 to 7 show the badge is valid and that a real person, over 18, birthday never shown, stands behind it. They do not show that the caller owns the badge, because a badge is public. Only the paid door proves ownership: the payment has to be signed by the badge's registered wallet.

### Why the payer binding matters

A badge string is public. Anyone can copy it. Herald closes that hole by making the payment the proof of possession: the x402 payment transaction is signed by the payer's key, and Herald only settles it if the signer is the `agentWallet` the badge's owner set on chain (fallback: the badge's `owner_account` when no wallet is set). A stranger waving a stolen badge passes the free check and then fails at payment, before any funds move. Identity, registry and payment are one check, not three features.

The check runs three times: on the claimed sender before verify, on the payer the facilitator authenticated against the account's on-chain keys after verify, and in `onBeforeSettle` right before money moves. A test runs the official `@x402/concordium` client and facilitator end to end with throwaway keys and shows a validly signed payment from the wrong wallet never being submitted, and a spoofed sender failing the signature check ([`test/x402-integration.test.ts`](test/x402-integration.test.ts)).

## Concordium pieces, and where they are in the code

| Piece | What Herald does with it | Code |
|---|---|---|
| Agent Registry (CIS-8004 `<12802,0>`) via the hosted MCP service | `check_badge`, `get_agent_wallet`, `contract_info`, `tools/list` drift check, all builder tools for registration | [`lib/registry.ts`](lib/registry.ts), [`lib/badge.ts`](lib/badge.ts), [`scripts/mcp.ts`](scripts/mcp.ts) |
| Verified by Concordium badge | Parsed (short or CAIP-19), trusted-registry allow-list, read from `capabilities.extensions` of a card | [`lib/badge.ts`](lib/badge.ts) |
| ERC-8004 / A2A Agent Card | Herald composes its own card, serves the exact hashed bytes, and re-hashes every visitor's card itself | [`lib/card.ts`](lib/card.ts), [`app/.well-known/agent-card.json/route.ts`](app/.well-known/agent-card.json/route.ts), [`scripts/build-card.ts`](scripts/build-card.ts) |
| Concordium ID (zero-knowledge proof) | The badge owner proves that a real person, over 18, birthday never shown, stands behind it, with a VerifiablePresentationV1 (one Concordium ID statement on the account credential, `dob` range) bound to the badge (nonce, ResourceID, owner's credential, fresh block). Herald verifies it on chain and re-verifies it on demand. Nothing personal is revealed | [`lib/idproof.ts`](lib/idproof.ts), [`lib/idattest.ts`](lib/idattest.ts), [`lib/identity.ts`](lib/identity.ts), [`scripts/id-attest.ts`](scripts/id-attest.ts) |
| CIS-8 External Key Registry `<12801,0>` | Door step 6, Linked key (optional, passes when there is none): an agent that also runs as an Ethereum key links it with CIS-8 (EIP-191 signature checked on chain); Herald checks the registration is active and belongs to the badge's owner or agentWallet | [`lib/linkedkey.ts`](lib/linkedkey.ts), [`scripts/cis8-link.ts`](scripts/cis8-link.ts), [`scripts/set-external-reference.ts`](scripts/set-external-reference.ts) |
| x402 `exact` with sponsored transactions | Own in-process facilitator with a sponsor account, 402 in CCD, payer binding hooks, settle and finality | [`lib/x402.ts`](lib/x402.ts), [`lib/door.ts`](lib/door.ts) |
| Registry transactions | `{receive_name, parameter_hex}` → contract update → sign → submit → finalize | [`lib/signing.ts`](lib/signing.ts), [`scripts/`](scripts) |

Herald is registered as an agent too, with its own badge (`JyP9YWaRAYoD7Uj4rKAsi`) and card at [`/.well-known/agent-card.json`](https://useherald.vercel.app/.well-known/agent-card.json): a doorman with a badge that checks badges. How it was done: [`docs/REGISTER.md`](docs/REGISTER.md).

## Live

- Demo: [useherald.vercel.app/door](https://useherald.vercel.app/door). Press the buttons; no wallet needed.
- Herald's badge: `JyP9YWaRAYoD7Uj4rKAsi` ([free check](https://useherald.vercel.app/api/check/JyP9YWaRAYoD7Uj4rKAsi))
- MCP server: `https://useherald.vercel.app/api/mcp` (four tools, no keys held)
- A paid admission on the publisher API: [18367571…](https://ccdexplorer.io/testnet/transaction/18367571feabc348cf3b0bbfa4f7e456be5402fe03de3fc26644820419eddb01). The Badged crawler pays 7 CCD to the publisher's own account for a pass, then reuses the pass with no new payment. Herald's sponsor account pays the network fee.
- Registrations, card pins and the revoke: tx table in [`docs/HANDOFF.md`](docs/HANDOFF.md)
- Live e2e evidence: [`docs/evidence/e2e-2026-11-26-crawl.md`](docs/evidence/e2e-2026-11-26-crawl.md) (and the first run on the old door, [`e2e-2026-11-26.md`](docs/evidence/e2e-2026-11-26.md)). The anonymous scraper gets the free tier, the revoked and borrowed badges are refused, the badged crawler pays once and is admitted.

## Put Herald in front of your API

The free check works from any stack:

```sh
curl https://useherald.vercel.app/api/check/<badge>
# 200 {"verdict":"pass", "idpName": "...", "checks": [...]}   or   403 {"verdict":"refused","reasons":[...]}
```

Or put the whole door in front of a route with the [herald-door](https://www.npmjs.com/package/herald-door) package (source in [`packages/door`](packages/door)):

```sh
npm i herald-door
```

If you'd rather build it yourself, `pnpm pack:door` writes `.pack/herald-door-0.1.1.tgz`, and `npm i ./herald-door-0.1.1.tgz` installs that. CI packs it, installs the tarball into `packages/door/examples` and compiles the examples against it (`pnpm check:door-tarball`). This is the code that runs [The Herald Dispatch](app/api/crawl/%5Bslug%5D/route.ts) (my own dev log, run as a publisher so you can try the door; it's not a customer), and CI compiles it from [`packages/door/examples/next-route.ts`](packages/door/examples/next-route.ts):

```ts
import { heraldDoor } from "herald-door";

const door = heraldDoor({
  engine: heraldEngine,            // Herald's engine: registry, Concordium ID, x402 (lib/engine.ts)
  priceMicroCcd: 7_000_000,
  payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6",
  mode: "enforce",                 // or "log-only"
  freeTier: { perHour: 3 },        // unbadged visitors keep a free tier
});

export const GET = door.next(async (_req, ctx) => {
  const a = await loadArticle((await ctx.params).slug);
  return a && { name: `articles:${a.slug}`, description: a.title,
    produce: async () => a, teaser: async () => ({ title: a.title, teaser: a.firstParagraph }) };
});
```

The same door is available as Express middleware (`door.express(...)`, [`examples/express.ts`](packages/door/examples/express.ts)). Today the engine runs inside a Herald deployment (Node runtime, with a funded sponsor account); the package holds the policy and the adapters.

## Use it from MCP

Herald runs a hosted MCP server at `/api/mcp` (streamable HTTP, no keys held) with four tools: `herald_check_badge`, `herald_quote` (the parsed 402: price, asset, payTo, feePayer, expiry), `herald_submit` (knock with a signed payment) and `herald_receipts`.

Paying needs your agent's own key, so that part runs on your machine: `agents/mcp-door.ts` is a local stdio MCP server with `knock_and_pay {url, max_price}` and `whoami`. Add it to Claude Desktop, Cursor or any MCP client:

```json
{ "mcpServers": { "herald-door": { "command": "pnpm", "args": ["--dir", "/path/to/herald", "mcp:door"],
  "env": { "CONCORDIUM_NETWORK": "testnet", "HERALD_AGENT_WALLET_EXPORT": "/path/agent.export", "HERALD_AGENT_BADGE": "<badge>" } } } }
```

## The real AI agent

`pnpm agent:llm -- --base https://useherald.vercel.app` (and the "Real AI agent" panel on `/door`) gives a language model a Concordium wallet and a 10 CCD budget. Its task: research how the payer binding works. It reads the Dispatch's index, asks for a quote, decides whether the price fits, pays from its own wallet through the same tools as the MCP door, reads the article and writes three sentences with the explorer link. Its badge links its Ethereum address with CIS-8, so the door shows "Also runs as 0x4510…03fb on Ethereum".

The model is set by env, with no gateway and no card: `HERALD_LLM_PROVIDER` (`google`, `openai-compatible` or `mistral`), `HERALD_LLM_MODEL`, `HERALD_LLM_API_KEY`, `HERALD_LLM_BASE_URL` (OpenAI-compatible only), `HERALD_LLM_LABEL` and `HERALD_LLM_ORDER`. The hosted button uses Gemini's free tier through the native Google API. On my own machine I run it against a local model:

```sh
HERALD_LLM_PROVIDER=openai-compatible HERALD_LLM_BASE_URL=http://127.0.0.1:11434/v1 \
HERALD_LLM_MODEL=qwen2.5:3b HERALD_LLM_LABEL="Ollama on my machine · qwen2.5:3b" \
  pnpm agent:llm -- --base https://useherald.vercel.app
```

The page shows "Starting the agent…" until the first model call answers. Then it says `LIVE: <provider>` for the whole run, or, if every provider fails before answering (a busy free tier gets one retry after 2 s), `SCRIPTED: live model unavailable (<reason>)`. The scripted run does the same tool sequence with fixed reasoning, still knocks and pays on testnet, and is labelled in the receipt (`demo:llm-scripted`). Nothing pretends to be the model. A second live path needs no model hosting at all: drive `agents/mcp-door.ts` from any MCP client (Claude Desktop, Cursor), and that client's model does the deciding.

## Install it in log-only mode first

You don't have to block anyone on day one. In log-only mode Herald never blocks: it runs the free checks on every badge it sees, records what it would have decided, and serves the content as usual. After a week, `GET /api/crawl/report` (or the report on `/crawl`) tells you what share of your agent traffic carried a valid badge.

```ts
const door = heraldDoor({
  engine: heraldEngine,
  priceMicroCcd: 7_000_000,
  payTo: "<your account>",
  mode: "log-only",   // watch first; switch to "enforce" when the numbers say so
});
```

On this deployment the Dispatch's mode comes from `HERALD_DOOR_MODE` (`enforce` or `log-only`).

If your server doesn't run Herald, [`packages/door/examples/express-outside.ts`](packages/door/examples/express-outside.ts) is the snippet to paste. Said plainly: `remoteCheckEngine()` is log-only. It sends the free checks to Herald's public `/api/check`, with no keys, and records what it would have done. It never takes a payment and it doesn't gate your content. The paid lane today runs through `/api/p/<slug>` (next section). To get a slug, DM [@levithefirst on X](https://x.com/levithefirst).

### One env entry per publisher

To charge for a site without touching its code, Herald can sit in front of it as a reverse proxy. Each entry in `HERALD_PUBLISHERS` gets a door at `/api/p/<id>/<path>`. Admitted requests are forwarded to the publisher's `origin` and its page comes back; refused or unpaid requests never reach the origin. Payments go to the entry's own `payTo`, and receipts carry `publisher:<id>`.

```json
[{ "id": "my-blog", "name": "My Blog", "origin": "https://blog.example.com", "payTo": "<testnet account>",
   "price": 7000000, "mode": "log-only", "freeTier": 3 }]
```

The Dispatch is the built-in entry `dispatch` (`/api/p/dispatch/<slug>`), served in-process so there's no open origin to go around the door. No outside publisher is configured on this deployment.

## A fast lane, not a wall

Visitors without a badge keep the free tier (on the Dispatch: 3 requests an hour per IP address, each a teaser with the title and first paragraph, then a `429` that explains the fast lane). **What the limit counts:** the visitor's IP address, separately for each section of the site, and only for requests that carry no badge. It is not per badge and not per owner. A badged agent never touches it, and a paid pass has its own count: 50 requests per pass. Badged agents skip API-key sign-up and pay per page for the full text. A badge that fails a check (revoked, card swapped, no Concordium ID proof, wrong payer) gets a `403` with the failing step: a bad badge is worse than none.

## What it costs, and how fast

| Call | Cost to the agent | Cost to you | Time |
|---|---|---|---|
| `GET /api/check/{badge}` | nothing | nothing (one registry call, cached 60 s per badge) | about 1 s uncached, instant cached |
| Door, refused | nothing | nothing | same as the check |
| Door, admitted (pays) | the price you set (demo: 7 CCD for a 15-minute pass, up to 50 requests), zero fees | one sponsored transfer fee (measured 5.079346 CCD, €0.0127, on testnet), paid by your sponsor account | the check plus about 10 s for the payment to finalize |
| Door, admitted (pass) | nothing more | nothing | the cached check, about 100 ms |

The fee is real money for whoever runs the door, so I measured it. Concordium prices energy in euros: the chain's EUR per energy is 1/50,000, so the 635 energy of one sponsored transfer is €0.0127 whatever CCD trades at. In CCD it was 5.079346 CCD on [f37c09e9…](https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9), and 5.197665 CCD on the first paid admission, [bf32ec8e…](https://ccdexplorer.io/testnet/transaction/bf32ec8e33fbf66b210673a57ac92266e31f75a92754bce77adac93a6713a989), because the CCD price moved. So a 1 CCD price would lose money on every sale. The door now charges 7 CCD for a pass of up to 50 requests (about 0.14 CCD per article at full use), and it refuses to start the paid door if the price is below the fee floor × 1.2 (the floor is 5.2 CCD, the larger measured fee rounded up). Every explorer link on `/door` sits next to the line "Paid 7 CCD; the fee Herald sponsored was 5.08 CCD (measured); this pass covers 50 articles." On mainnet the price moves to EURR or USDR (see `docs/GO-LIVE.md` §3 and §4).

Ten seconds per payment is fine once per pass, and a pass works like a ticket (bought by the registered wallet, good for 15 minutes or 50 requests, usable by whoever holds it). After paying, the agent gets `X-Herald-Pass`: an HMAC-signed token bound to the badge and its agentWallet, scoped to the resource family, 15 minutes, 50 requests. Requests with the pass skip payment, but the door still re-runs the free checks (cached 60 s), so revoking the badge kills the pass within a minute.

**Who gets what today.** On this deployment the publisher gets the full price, Herald pays the network fee, and Herald earns nothing. A fee on mainnet is a plan, not revenue: see [docs/GO-LIVE.md](docs/GO-LIVE.md) section 3.

## Run it yourself

```sh
git clone <this repo> && cd herald
pnpm i
cp .env.example .env.local        # testnet only; keys optional for the free check
pnpm dev                           # http://localhost:3000, /api/check works with no keys
CONCORDIUM_NETWORK=testnet pnpm tsx agents/visitor.ts --as stranger --url http://localhost:3000/api/door/headline
```

To take payments you need a funded testnet sponsor account and payTo address. To run all four demo visitors, follow [`docs/REGISTER.md`](docs/REGISTER.md).

Checks: `pnpm typecheck && pnpm lint && pnpm test && pnpm check:secrets && pnpm build`.

## Record keeping

Every request that ends in a decision writes a receipt: time, badge, verdict, reasons, the checks, tx hash, explorer link and the Identity Provider's name. No IP addresses, no owner accounts (only a SHA-256 of the owner account, for counting). Why a person is on the hook, not just named: a Concordium account credential carries the owner's identity encrypted to independent anonymity revokers. Herald never sees it, but under a lawful order the revokers and the Identity Provider together can tell who stands behind an abusive agent. Herald shows you the Identity Provider's name. The chain keeps the rest locked away. That's what "accountable" means here.

That's the kind of log the EU AI Act's record-keeping duties point at: who was let in, on whose responsibility, and why, without storing anything personal.

## Judging criteria

| Criterion | Where Herald scores it | Proof a judge can click |
|---|---|---|
| Depth of integration (identity, Agent Registry, payments) | Badge check via hosted MCP + own hash re-check; IdP-backed owner shown; Herald is itself registered; x402 `exact` with own sponsor facilitator; payer bound to the on-chain agentWallet; revoke path | `/door`, `/api/check/{badge}`, [`lib/badge.ts`](lib/badge.ts), [`lib/x402.ts`](lib/x402.ts), explorer links |
| Credible path to production | Drop-in `/api/check` + middleware; mainnet switch, PLT pricing, sponsor economics, abuse model, grants | [`docs/GO-LIVE.md`](docs/GO-LIVE.md) |
| Working end-to-end flow | Four real visitors on testnet from a button; e2e evidence file | `/door`, [`docs/evidence/`](docs/evidence) |
| Usefulness | API owners scraped or spammed by anonymous agents; agents that want paid access without API keys | "Who it's for" above |

## Limits and what's next

- Testnet only for now. **Not audited:** no outside security review of the code or the payment path has been done. The mainnet profile is written in `lib/network.ts` behind a flag that stays off; the plan is in [`docs/GO-LIVE.md`](docs/GO-LIVE.md).
- Prices are in CCD. The EURR door only quotes until Concordium issues Herald testnet EURR.
- Revocation takes up to 60 seconds to reach the door (badge check cache).
- Done: [herald-door](https://www.npmjs.com/package/herald-door) 0.1.1 on npm, the MCP door, and the zero-knowledge proof that a real person, over 18, birthday never shown, stands behind each badge.
- Next: a first outside publisher in log-only mode, a testnet stablecoin, then mainnet (a plan, not audited).

## Licence

MIT, © 2026 levithefirst. See [`LICENSE`](LICENSE).

Built by levithefirst.
