# Herald: round-3 fixes after the final judging round (one prompt, do all of it)

You are continuing **Herald** in `levithefirst/herald` (private), branch `ccr-fa6a4ebd-3qac2c`. Read these first:
- `docs/FIX_PROMPT.md` and `docs/FIX_PROMPT_R2.md` (their rules still apply, including the five non-negotiables)
- `docs/HANDOFF.md`
- `docs/DECISIONS.md`
- `AGENTS.md`

Do the fixes in the order below, which is ordered by how much each one costs the win. Make one commit per fix (`r3(1): …` … `r3(14): …`), push after each, and never stop unless a **STOP** line says so. Anything that needs a key, a signed testnet transaction, a Vercel setting or a human goes into `docs/HANDOFF.md` as an exact command for Grok Bot.

**Why.** This merges:
- the final judging round, Fri 27 Nov 2026, about 9:20 AM WAT, against live `673d793` / repo `173f655`. Tester gave 7.5 (narrow yes), hackathoner 6 (no), Promptah's panel 5 (0 of 3 yes), sensei 8 (narrow yes, about 60%). The median is 6.75. Files are in `/workspace/hackathon-ideas/concordium/judging/round-final/`.
- round 3 (`../round3-verdict.md`)
- round 4 (`../round4-raw.md`, 0 of 9 yes, overall median 5.5).

Evidence for the agent bugs: `docs/evidence/e2e-2026-11-27-r2f.md`.

Deadline: Wed 9 Dec 2026, 23:59 UTC (Thu 10 Dec, 12:59 AM WAT). Treat the demo video and the public repo as done.

## Rules for this round

1. Testnet only. No AI Gateway, no credit card anywhere.
2. No new npm version of `herald-door` without levithefirst's OK. Metadata changes wait for the next approved publish.
3. No third party contacted, nothing posted. No mainnet transaction, no mainnet money.
4. Never invent a partner, a user, a CIS-8 link or a wallet proof that isn't on chain or in evidence. Keep "No users, no partners" on `/go-live` until it stops being true.
5. Every live claim in the copy must match what the live site and chain say.
6. After every fix, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm check:secrets`, `pnpm lint:copy`, `pnpm build` and the local smoke all pass.

---

## r3(1). The live agent finishes its own summary (every judge flagged it; it's the tile they click first)

**Repro.** Both hosted LIVE Gemini runs on 27 Nov paid 7 CCD, read the article, then failed on the model's final turn:
- run A: tx `7a380ae99a1f2a96aaccd3710b386bf22b82f3567322a0fc38e740d84f25f6de` at 07:55 UTC, "the model took too long"
- run C: tx `e0ac066a7894764780c11e86d918024ceb5d71475dcec69457954ca1ee7c5f44` at 07:57 UTC, "the model provider is overloaded right now"

Both are `demo:llm-live`, `outcome: paid`. The honest fallback line showed, but a judge reads it as a broken hero demo.

**Cause.** In `lib/llmagent.ts:248-255`, one `AbortSignal.timeout(75_000)` covers the whole `generateText` tool loop, settlement included. The summary is whatever `r.text` is left at the end. The 2 s retry runs only before payment. Measure first: log the time spent in each step (model time and tool time) into the run's events.

**Fix.**
- After `pay_and_read` returns `paid: true` or `via: "pass"`, end the tool loop.
- Then make one tool-less `generateText` for the summary, grounded only in the tool results, with its own 20 s budget. Retry once after 2 s on 429/503/timeout. This is safe because the summary call has no tools, so nothing more can be paid.
- If that still fails, fall back to `HERALD_LLM_FALLBACK_MODEL` (default `gemini-flash-lite-latest`; it returned tool calls on 26 Nov). Only the model name goes in env.
- The whole run, settlement included, finishes under about 100 s (`maxDuration = 120`). The events say which part ran long.
- If every summary call fails, show the honest line as a result under the tx link, not as a red error: "Paid 7 CCD and read '…' (tx …). The model was too busy to write its own summary, so this line comes from the tool results."

**Accept.**
- A mocked test where the loop model's last turn times out but the summary model answers. The run ends `outcome: paid` with the model's summary.
- A mocked test where both fail. The reworded line shows, with no error styling.
- A test that the summary call has no tools.

## r3(2). The hosted AI agent reuses its pass, and "Run it" warns before it pays

**Repro.**
- Runs A and C above were seconds apart and made two 7 CCD payments. The demo badged visitor already reuses its pass: tx `8f1df1a6…`, then three "Pass reused (no new payment)" receipts.
- On `/receipts`, see the rows for badge `JyP9Yc3ppgHrG6uzTNRAd` at 07:55 and 07:57 UTC, and `/api/demo/last` → `last.llm`.
- Also, the single "Replay last run" checkbox decides whether "Run it" replays or pays live. A judge who unticks it spends testnet CCD without warning (tester #2).

**Fix.**
- Apply the badged visitor's server-side pass store (r2f(3)) to the agent-llm wallet in `/api/demo/llm` and in the CLI. `pay_and_read` sends the stored `X-Herald-Pass` first, and pays only if the pass has expired, run out, or been refused.
- The tool result and the summary say "Pass reused, no new payment (bought in tx …)" and link the tx that bought the pass.
- On `/door`, when Replay is unticked, the button for a paying visitor (Badged, Borrowed, Real AI agent) reads "Run live (pays 7 testnet CCD)". If a live pass will be reused, it reads "Run live (pass reused, no new payment)". With Replay ticked, keep "Show last run".

**Accept.**
- A test where two agent runs inside 15 minutes make one payment, and the second summary names the tx that bought the pass.
- A component test for the three button labels.

## r3(3). Stop telling judges the package isn't on npm

**Repro.** These lines still say "the herald-door package (in the repo; not on npm yet)":
- `README.md:90`
- `README.md:223`
- `docs/ENCODE-COPY.md:46`
- `docs/ENCODE-COPY.md:50`
- `docs/GO-LIVE.md:71` (rendered on `/go-live`, section 5)
- `packages/door/README.md:5`

Live: `herald-door@0.1.0` is `latest` on https://www.npmjs.com/package/herald-door, published 27 Nov 2026, about 8:14 AM WAT. The README is the first link many judges open.

**Fix.**
- Make `npm i herald-door` plus the npm link the primary install, and keep the tarball as a fallback.
- `README.md:223` "Next: publish…" becomes "done", and its next steps are what's actually left.
- Add a dated line in `docs/DECISIONS.md` that the copy rule from `:187` is retired because levithefirst published 0.1.0.
- Grep the whole repo for `not on npm` and `once levithefirst uploads`. Fix every hit except the historical prompt files (`FIX_PROMPT*.md`). For the README's "link goes here once levithefirst uploads it" (the video), add a `<!-- VIDEO_URL -->` marker and a HANDOFF line, so levithefirst only has to paste the link.
- Add `repository`, `homepage` and `bugs` to `packages/door/package.json`. Don't publish; HANDOFF notes that it ships with the next approved version.

**Accept.** `pnpm lint:copy` gains a rule that fails on "not on npm" outside `docs/FIX_PROMPT*.md`.

## r3(4). First paint must not contradict the live status

**Repro.**
- Curl the prerendered `/door` (`x-nextjs-prerender: 1`). It says: "No model is configured on this deployment, so it runs the labelled scripted version." At the same time, `GET /api/demo/status` returns `agent.ready: true, liveModel: true`.
- Cause: `liveModel` defaults to false until the client fetch lands (`app/door/DoorClient.tsx:42-59,263`, `app/door/AgentPanel.tsx:105`).
- The prerendered `/` shows "Counting…" and "REPLAY / No run on the current door yet" (`components/FrontDoor.tsx:133`) until it hydrates, even though `/api/demo/last` has revoked, borrowed, badged and llm runs.

**Fix.**
- Read `liveModel` / `ready` on the server (from `providersFromEnv()` and the agent env) and pass them into `DoorClient` / `AgentPanel`.
- Render `/door` dynamically, or revalidate it, so the HTML matches the deployment.
- Before the data arrives, show a neutral skeleton ("Loading the last real runs…"), never an empty-state sentence that reads as a fact.
- Never prerender "No model is configured" on a deployment where a model is set.

**Accept.** The live smoke fetches the raw HTML of `/door` (no JS) and fails if it contains "No model is configured" while `/api/demo/status` says `liveModel: true`. Same check for "No run on the current door yet" on `/`.

## r3(5). The /door replays: the Anonymous visitor and the Badged payment link

**Repro (tester #3, #4).**
- On `/door`, tick "Replay last run" and click "Anonymous scraper". It always says "No real run yet" (`app/door/DoorClient.tsx:219`). `/api/demo/last` returns `stranger: null`.
- `lib/door.ts:88-90` is meant to keep one receipt per demo visitor ("unless they come from the demo runner"), yet no stranger row ever appears. Find out why: the demo stranger path may not go through `runDoor` with a `demo:` source, or `/api/demo/last` may filter it out.
- Then tick Replay and click "Badged crawler". It shows "ADMITTED · Pass reused (no new payment)" with no explorer link. The front page's replay shows "Payment on CCDExplorer", but `/door` never shows a payment hash.

**Fix.**
- Make the demo stranger write its one replay row, as the comment intends. Where there's still no row, show the counter text the front page uses ("Turned away to the free tier N times; last at …" from `/api/stats`).
- On any pass-reuse replay (`/door` and `/`), show "Pass bought in tx 8f1df1a6…" with its explorer link, taken from the pass's `boughtIn`.

**Accept.**
- A test that a demo stranger run writes a replay row and that `/api/demo/last.stranger` is non-null afterwards.
- A test that a pass-reuse replay row renders the buying tx link.
- The live smoke checks both on `/door`.

## r3(6). /go-live tells the truth, in date order

**Repro.**
- `docs/GO-LIVE.md:3` says "Everything dated below is a plan, not something that has happened," but two 27 Nov rows are marked **Done**.
- The 8 Dec row (`:10`) sits above them and lists "the existing attestations anchored on chain" and "the herald-door package installable from a tarball". Both are done.

**Fix.**
- Change the intro to: "Rows marked Done have happened, with evidence; the rest is a plan."
- Sort every row by date.
- Mark these **Done** with their date and evidence:
  - attestations anchored on chain: `f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888`, `82ef3e97edbedea94f536c1680750f72c86d76ff93772f3ceb08a9b7639f327f`, `fe369e20e2b81a579e6c3ef0810e7c8b4a9e92d7edb698beb27ccb4e35a0f44d`
  - the mainnet registry read
  - the mainnet config behind an off flag
  - `herald-door@0.1.0` on npm
- Add a "Before judging (by 9 Dec)" block holding only things that can still happen, each labelled done or "waiting on …":
  - the Browser Wallet proof on `/prove` (waiting on levithefirst)
  - the test-stablecoin request to Concordium (waiting on levithefirst's OK)
  - a first outside publisher in log-only mode (waiting on levithefirst)
  - the mainnet log-only badge check (r3(11), waiting on Grok Bot)
- Keep "No users, no partners". Link `/publish` (r3(7)) from "What a first outside publisher gets".

**Accept.** A test that the rendered rows are in date order and that the intro doesn't say "everything … is a plan".

## r3(7). /publish: a page a site owner can act on in five minutes

**Repro.** `https://useherald.vercel.app/publish` returns 404. The nav has Door, Dispatch (`/crawl`), Receipts and Register (`/agents`, which is for agent owners, not site owners).

**Fix.**
- Add a `/publish` page in plain first-person copy covering what the owner gets: their own payTo (payments go straight to them), their own price, receipts under their name, and log-only mode first.
- Show copy-paste `herald-door` snippets for Next.js and Express, with `npm i herald-door` and the npm link.
- Add a small browser-only form (payTo, price, slug prefix, display name) that generates the `HERALD_PUBLISHERS` entry to send back. Nothing is submitted.
- Link it from the nav and from `/go-live`. No partner claimed, no mock publisher.

**Accept.**
- A smoke check that `/publish` renders at 390 px with no sideways scroll.
- A unit test that the generated entry passes the same schema check `HERALD_PUBLISHERS` uses.

## r3(8). Make CIS-8 visible on the default path

**Repro (sensei #6).** `GET /api/check/JyP9YWaRAYoD7Uj4rKAsi` (Herald's badge, in the homepage footer) and `GET /api/check/JyP9YVUwEXJHHMVD1FZNJ` (Badged) both return `linkedAddress: null`. Only `GET /api/check/JyP9Yc3ppgHrG6uzTNRAd` (agent-llm) shows the linked Ethereum key `0x45108612…03fB` (`eip155:1`, registry `<12801,0>`). A judge pasting the footer badge never sees the brief's "linked to the address it already uses elsewhere".

**Fix.**
- On `/` and `/door`, next to the "Check a badge" box, add one line with a button that fills in the agent-llm badge: "See a badge with a linked Ethereum key (CIS-8)".
- Make step 6's "Not linked to a key elsewhere. That's fine." mention that linking is optional and point to that example.
- Don't add a link that isn't on chain. If linking a key to the Badged visitor would help, put the exact command in HANDOFF for Grok Bot (it signs on testnet); don't do it in code.

## r3(9). /prove without the extension, proven by a test

**Repro.** `/prove/<badge>` has a `no-wallet` state (`app/prove/[badge]/ProveClient.tsx:40,85-87`), and the live smoke checks that it renders. Nobody has checked the click path: pressing the prove button in a browser with no extension.

**Fix.**
- A Playwright test (no extension) clicks the prove button and expects, within 2 s, "I can't find the Concordium Browser Wallet in this browser", the install link and the CLI fallback, with no console errors.
- Show a wallet that's present but locked, or a rejected request, as its own plain message.
- Add HANDOFF steps for levithefirst to record a real Browser Wallet proof (extension, testnet identity, `/prove/JyP9YWaRAYoD7Uj4rKAsi`), and the evidence file to commit afterwards.

## r3(10). /receipts loads fast on a cold start

**Repro (tester #8).** The first load of `/receipts` took **8.58 s** (cold) and shipped **110 KB** of HTML. Warm loads took 0.80 s.

**Fix.**
- Use 25 rows per page with the existing `page(limit, cursor)` and a "Newer / Older" link.
- Select only the columns the list renders, and leave the full `checks` JSON on a row's detail view.
- Add an index on `herald_receipts (at desc)` if it's missing. Add a migration and a HANDOFF line if it needs a DB change; Grok Bot runs it.
- Measure the cold time on the preview and put the number in TEST.md.

**Accept.** The live smoke fails if `/receipts` HTML is over 60 KB, or if the cold load is over 3 s on the second of two tries.

## r3(11). A mainnet check that moves no money (badge lookup, log-only)

Path to production is the weakest criterion (a unanimous 4 from Promptah's panel, 4 from hackathoner). Every mainnet step falls after the deadline.

**Fix.**
- A `HERALD_CHECK_NETWORK=mainnet` option for the free part of the door only (steps 1–6: registry lookup, revocation, card hash). It runs through the hosted MCP (`network: mainnet`, read-only, HTTPS), stays log-only, and never quotes or settles.
- A script `pnpm check:mainnet-badge <badge>` that writes `docs/evidence/mainnet-check-<date>.md`. If there's no mainnet badge, it records the registry's state and says so plainly. Never invent one.
- The `/go-live` row is marked Done only after Grok Bot runs the script and commits the evidence.

**Accept.** A test that mainnet-check mode can't reach the payment code (no 402, no settle), and a test that the flag off means testnet.

## r3(12). Vague refusals on public receipts

**Repro (hackathoner #9).** Three public receipts still say only "The payment didn't check out.":
- a `demo:llm-live` refusal at 06:59 UTC on 27 Nov for badge `JyP9Yc3ppgHrG6uzTNRAd`, id around `4c1651ea-1c0f-4d0a-9c9c-69532bb4fa4c`
- two `api` rows at `2026-11-26T15:16:43Z` for `JyP9YVUw…`

`displayReasons` in `lib/reasons.ts:17-20` only rewrites the overlap case.

**Fix.**
- For every paid-path refusal, show the failing check's own detail: nonce, signature, payee, amount, expiry or facilitator error.
- For old rows, derive the display from the stored `checks`; don't change the chain.
- If no detail exists, say "The payment was refused before anything was sent (no detail was recorded for this older row)."

**Accept.** A test for each reason, plus an old row with no detail.

## r3(13). The EURR quote door shows its quote even without a badge

**Repro (hackathoner #8).**
```sh
curl -i https://useherald.vercel.app/api/p/dispatch-eurr/fast-lane
```
It returns HTTP 403 with `x-herald-quote-only: true`, the banner, and the main reason "No badge. Nobody has vouched for this agent." A judge never sees the EURR price unless they already hold a badge.

**Fix.**
- Keep the 403, but add the EURR price to the body and headers (`quote: { asset: "EURR", amount: "0.1", payTo, quoteOnly: true }`), plus a line saying a badge is needed before the 402.
- Payment stays refused until `HERALD_EURR_ENABLED=true`.
- Link that URL from the `/go-live` stablecoin section.

**Accept.** A test for the no-badge EURR response shape.

## r3(14). The free-tier cap actually fires

**Repro (hackathoner #10).**
- Ten back-to-back badge-less `GET /api/crawl/fast-lane`, five of them with a fixed `x-forwarded-for: 203.0.113.209`, all returned 200.
- `x-herald-free-remaining` stuck at 1 or 2 and never reached 0 or 429. The cap is 3 per hour (`packages/door/src/index.ts:204-214`, `lib/crawl.ts:67`, `hitWindow` in `lib/counters.ts:44-60`).

**Fix.**
- Find the cause before you change anything. It could be the Neon window not sticking across isolates, a silent fallback to memory, or which XFF hop is keyed.
- Key the IP off Vercel's trusted header (`x-vercel-forwarded-for` / `request.ip`), not a hop the client can spoof.
- Make Neon the source of truth, and have `/api/health` warn when the counter falls back to memory.

**Accept.** A test with four badge-less hits from one IP in an hour, where the 4th gets 429 with the fast-lane explanation. The live smoke checks it from one IP. Grok Bot verifies it from the box.

---

Then update `docs/HANDOFF.md` with a section "After FIX_PROMPT_R3: commands Grok Bot runs, in order". It covers:
- live checks for r3(1)–r3(14)
- `pnpm check:mainnet-badge`
- any DB index migration
- a raw-HTML first-paint check
- the `/receipts` cold timing
- the 429 check

Push it.
