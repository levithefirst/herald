# Decisions and differences from the brief

Where the live service disagreed with the brief, I trusted the live service. Checked on Thu 26 Nov 2026.

## Registry service

1. **Builder tools do not return `{ hex, schema_json }`.** `build_register` (and the other `build_*` tools) return
   `{ network, contract_address, receive_name, parameter_json, parameter_hex, suggested_energy, sender }`.
   `receive_name` is `CIS-8004.register` etc. `scripts/sign-and-send.ts` builds the `Update` transaction from
   `contract_address` + `receive_name` + `parameter_hex` and uses `suggested_energy` as the max execution energy.
2. **"No agent" is a 200, not a 404.** `/v1/check-badge/<unminted token>` answers `200` with
   `checks.on_chain_agent_found: false` and `on_chain: null`. Herald treats both that and a `404` as "No agent with this badge."
3. **"Revoked" is a 200, not a 409.** A revoked agent answers `200` with `on_chain.status: "Revoked"` and
   `checks.status_active: false`. Herald treats both that and a `409` as "revoked by its owner."
4. **Untrusted registry.** The service itself answers `checks.contract_is_registry: false` for a token in another contract.
   Herald refuses at step 2 before calling the service, using its own allow-list (`TRUSTED_REGISTRIES`).
5. **`parse_token_address` rejects the CAIP-19 form.** Herald parses badges locally with
   `tokenAddressFromBase58` from `@concordium/web-sdk` and strips the `ccd:<chain>/cis-2:` prefix itself.
6. **`build_agent_card` returns an A2A card without the ERC-8004 fields** (`type`, `services`, `x402Support`,
   `registrations`). `scripts/build-card.ts` adds those fields, keeps the badge in `capabilities.extensions[]`,
   then hashes the final bytes itself. The registry's hash is only used for the plain card.
7. **`/v1/check-badge/<account>` reports `network: mainnet`** for an account address. Herald never calls it with an account.

## Sandbox

8. **gRPC on port 20000 is not reachable from the Claude cloud sandbox** (TLS reset through the egress proxy).
   Every gRPC path (identity, facilitator, signing scripts, `/api/health` block height) is unit-tested with recorded
   fixtures and fakes, and runs live on Vercel (Node runtime) and on Grok Bot's box. `/api/admin/selftest` runs the
   gRPC checks inside the deployment.

## Door behaviour

9. **Step 6 "skip" is shown on the free check but closes the paid door.** If gRPC is unreachable the IdP name can't be
   read, so step 6 is a visible `skip`, never a `pass`. `/api/check` reports that. The paid door refuses before asking
   for money: "I couldn't confirm a person stands behind this agent right now, so I'm keeping the door shut."
   (Changed in judging round 1; it used to rely on settlement failing during a chain outage.)
10. **Step 4 re-hash is fail-closed.** If Herald can't fetch the card itself, it refuses ("I couldn't read the agent's card
    to check it myself") even when the registry says the hash matches. Card URLs must be `https` and public.
11. **Registry down = door shut.** Any registry error other than 400/404/409 refuses with
    "I couldn't reach the Agent Registry, so I'm keeping the door shut."

## Payments

12. **The facilitator runs in-process.** The door talks to `x402Facilitator` through a `LocalFacilitatorClient`
    (no HTTP hop). `/api/facilitator/{verify,supported}` expose the same instance; `/api/facilitator/settle` needs the
    admin token, and both only accept payments to Herald's own `payTo`, so nobody can spend the sponsor's fees on someone else's payee.
13. **Payer binding happens three times.** Before verify (cheap refusal on the claimed sender), after verify (on the
    payer the facilitator authenticated against the account's on-chain keys), and in `onBeforeSettle` (last gate before funds move).
14. **402 responses don't write receipts.** A 402 isn't a decision; the receipt is written when the visitor is refused or admitted.
15. **Single-use PAYMENT-SIGNATURE.** Concordium nonces already make a settled transaction unreplayable; Herald also keeps
    a 15-minute set of seen payment headers so it never verifies or settles the same signed payment twice.
16. **The `/door` demo runner calls the door in-process.** It runs the same `visit()` code as the CLI, with a transport that
    calls the same `knock()` the HTTP route calls, so each check can be streamed to the browser as it resolves.
    The CLI and `pnpm e2e:testnet` go over real HTTP.

## After FIX_PROMPT

17. **Step 6 is a Concordium ID proof, not an IdP name.** The owner proves `dob` ≤ today − 18 years with a
    `VerifiablePresentationV1` account proof. Binding: the proof's credential must be on the badge's owner account,
    `ResourceID` = `badge:<badge>`, `ConnectionID` = `herald`, single-use nonce issued for this badge in the last
    10 minutes, finalized block no older than an hour, then `verifyWithNode`. Attestations last 30 days and die if the
    badge changes owner. The door re-verifies the stored proof against the chain (cached 10 minutes); an unreachable
    node gives `reverified: null`, a failed re-verification refuses.
18. **No on-chain anchor for the proof request yet.** `VerificationRequestV1.createAndAnchor` is optional in the brief.
    It would cost a sponsor transaction per attestation; I left it out until the rest is live. `anchorTx` stays null.
19. **The parser fixture is a real ZK presentation from a throwaway seed** generated in the sandbox, with made-up
    values. It parses and its binding checks run, but it can't verify on chain because its credential doesn't exist.
20. **`@herald/door` holds the policy and the adapters; the engine stays in the app.** The package (no dependencies) has
    `heraldDoor()`, the Next.js wrapper, the Express middleware, lanes, free tier and log-only. The engine that talks to
    the registry, Concordium ID and x402 is `lib/engine.ts`, the same `knock()` as before. `/api/crawl/[slug]` and the
    `/door` demo runner both call the package; the old `/api/door/headline` still works for old links and evidence.
21. **The publisher is paid, not Herald.** `/api/crawl/*` pays `HERALD_PUBLISHER_PAYTO_ADDRESS`; the facilitator routes
    accept either payee (Herald's or the publisher's) and nothing else.
22. **The anonymous visitor now meets the free tier, not a 403.** On the Dispatch it gets a teaser (200, `X-Herald-Lane: free`)
    and, after the hourly allowance, a 429. The e2e run and `/door` expect that instead of "refused at step 1". The old
    `/api/door/headline` route has no free tier and still refuses at step 1.
23. **The e2e run matches by check id, not step number**, so renumbering steps (Fix 4) never breaks the evidence run.
24. **Mistral, called directly. No AI Gateway anywhere.** The agent uses `@ai-sdk/mistral` with `MISTRAL_API_KEY`
    (default model `mistral-small-latest`, `MISTRAL_MODEL` to change it). No gateway provider, no `AI_GATEWAY_*` env.
25. **Scripted fallback, labelled.** Without a key, or if Mistral fails before any payment, `runScripted` performs the same
    tool sequence (index, quote, budget check, pay and read) with fixed reasoning, a real testnet knock and payment, the
    `SCRIPTED` label on screen and `demo:llm-scripted` as the receipt source. If Mistral fails after paying, the run is not
    repeated (no double payment); it reports the payment it made.
26. **The tool caps payment at the agent's budget** whatever `max_price_ccd` the model passes.
27. **Hosted MCP is stateless.** A fresh `McpServer` and `WebStandardStreamableHTTPServerTransport` per request with JSON
    responses, so it works on serverless without sessions. Its tools knock on this deployment's own doors in-process
    (`lib/localdoor.ts`) and refuse any other URL.
28. **Steps renumbered by id.** Step numbers come from `lib/steps.ts` (`STEP_ORDER`); Linked key is step 6, the Concordium ID
    proof step 7, payment 8, payer 9, settle 10, admitted 11. Tests, e2e and UI match on step ids.
29. **Price 7 CCD buys a pass.** One payment: 15 minutes, up to 50 requests in the same resource family (`crawl`, `door`).
    The paid door refuses to run if a CCD price is below `HERALD_FEE_FLOOR_MICROCCD` × 1.2 (503 with the reason, and
    `/api/health` reports it). The pass is `hp1.<claims>.<hmac>` with `HERALD_PASS_SECRET`; uses are counted in Neon
    (`herald_passes`). A pass is bound to the badge and to the agentWallet at purchase; a wallet change or revocation kills
    it because the free checks re-run on every use. Without `HERALD_PASS_SECRET`, no passes are issued and every request pays.
30. **Pass reuses write a receipt** (admitted, no tx hash, reason "Pass reused (no new payment)") with the explorer link of
    the payment that bought it, so receipts never show the same transaction twice as a new payment.
31. **Stablecoin switch, no live EURR yet.** `HERALD_PRICE_ASSET=EURR|USDR` + `HERALD_PRICE_ATOMIC` puts the PLT in the 402;
    tested. The CCD fee floor isn't applied to PLT prices (different units); the operator sets the atomic price.
32. **Cards on `https://useherald.vercel.app`, re-pin waits for Grok Bot.** `pnpm repin:all` builds v3 cards for herald,
    visitor-badged and visitor-revoked on the stable base (agent-llm v1 is already there), checks the served bytes,
    and builds each `setAgentURI`. Dry run by default; `--send` submits (wallet-proxy works). The revoked token is still
    planned; a contract refusal for a revoked token is recorded, not fatal, and its card doesn't matter at the door
    anyway (step 3 refuses before step 4 reads the card). Old v1/v2 files stay so the current pins keep working.
33. **Flood control without a new paid service.** Per-IP fixed windows in Neon (`herald_windows`, hashed keys):
    door and crawl 60/min, MCP 60/min, `/api/id/*` 20/min, the AI agent 5/hour plus the demo's daily cap. 429 JSON with
    `Retry-After`. Badge-less refusals are counted in `herald_counters` instead of written as receipts (the demo
    runner's own badge-less visitor still writes one, so its REPLAY works). `/api/demo/last?visitor=` is one indexed
    lookup by source, and the badged visitor falls back to the pinned first paid admission. `/receipts` pages by cursor.
34. **`/` opens on the door.** The dark "hall" panel replays the last real run of each visitor (labelled REPLAY, cycling
    unless you pick one, still under reduced motion) and shows a live counter from receipts plus counted badge-less
    refusals. The pitch and the badge checker sit below. The page keeps one `h1` (visually hidden) for structure.
35. **`/api/check` is an optional catch-all** (`[[...badge]]`): short form, unencoded CAIP-19 in the path, or `?badge=`.
    Malformed badges are a JSON 400. `skipTrailingSlashRedirect` plus `app/api/[...rest]` make every unknown or odd
    `/api/*` path answer JSON, never HTML or a 308.
36. **Revoked refusals link to the revoke transaction** (from `agent_history`) and to the registry's badge-check entry.

## After FIX_PROMPT_R2

37. **Articles are compiled in, never read at runtime.** `scripts/gen-articles.ts` (prebuild, pretest) writes
    `lib/articles.generated.ts`. The runtime `readdirSync` was the root cause of the `/api/demo/llm` and `/api/byo`
    crashes on Vercel (only some routes traced `content/articles`).
38. **One label per agent run.** "Starting the agent…" until the first model response (LIVE `<provider>`) or until every
    provider's first call fails (SCRIPTED with the plain reason). Tools never run before the label is known, so nothing
    is paid under an undecided label. A failure after LIVE stays LIVE and shows the error. Receipt sources:
    `demo:llm-live`, `demo:llm-scripted`. Every tool returns `{ error }` with a plain reason instead of throwing; errors
    are mapped to plain words (`plainReason`) so no path, stack or env name reaches the page.
39. **Every `/api` route is wrapped in `withJsonErrors`** (`lib/jsonerrors.ts`): an unexpected error is JSON
    `{error, message}`, 502 when an upstream (registry, chain) failed, 503 otherwise, with a one-line server log and no
    path or stack. `pnpm test:smoke:live` runs the read-only smoke checks against a deployment and also requires the real
    402 terms from `/api/byo`; it never pays and skips the agent run.
40. **Fail closed on re-verification.** If the stored Concordium ID proof can't be re-verified against the chain
    (`reverified: null`), the person step is a `skip` warning, the free check's verdict is `warn` (never `pass`), and
    the paid door refuses before the 402, before verify and settle, and on pass reuse: "I couldn't re-check the owner's
    Concordium ID proof against the chain right now, so I'm not letting anyone pay. Try again in a minute." Only a
    successful re-verify is cached, for 10 minutes.
41. **Replays carry a door schema version.** `herald_receipts.schema_version` (old rows 1, the current 11-step door 2);
    `/api/demo/last` only returns current-schema rows, so `/` never shows a pre-fix run. The badged fallback is the
    7 CCD paid admission on the publisher API (`18367571…`). Admitted receipts carry the spread line built from the settle
    result ("Paid 7 CCD · fee Herald sponsored 5.14 CCD · net to publisher 7 CCD, net cost to Herald 5.14 CCD"); if
    the fee can't be read, the line says so instead of using a constant.
42. **Stable links only.** A test fails if the old branch-preview alias appears outside history files (HANDOFF, evidence,
    REGISTER, the prompts, recorded fixtures and the immutable versioned card files, including the revoked agent's).
43. **Pluggable models, no gateway.** `lib/llmproviders.ts` builds the list from env: `google` (native `@ai-sdk/google`,
    which carries Gemini's thought signatures across tool turns), `openai-compatible` (`@ai-sdk/openai-compatible`, for
    Ollama, Groq, OpenRouter; needs `HERALD_LLM_BASE_URL`) and `mistral`. Tried in `HERALD_LLM_ORDER`. A 429/503 on the
    first call gets one retry after 2 s; SCRIPTED only when every provider fails before answering. Small models get a
    two-line system prompt, tiny zod-validated tool schemas, a 6-step cap, and the run ends ("the model got lost")
    without paying if the model calls a wrong tool twice.
44. **Browser Wallet proofs bind the badge through the challenge.** The wallet's `requestVerifiablePresentation` makes
    the legacy web3-id format, which has only a 32-byte challenge (no ResourceID, no BlockHash). Herald sets the
    challenge to `sha256(nonce || "badge:" || badge)` with a single-use nonce it issued for that badge, and the page
    sends the nonce back with the proof. Freshness comes from the 10-minute nonce. The credId in the credential DID
    must be on the owner's account. On Vercel the proof is checked with `getPublicData` plus `verifyPresentation` at
    the last finalized block, and that block is stored. Rows carry `format` (`web3id-v0` or `vp-v1`), and the per-visit
    re-check uses the matching verifier. `/prove/<badge>` never blocks without a wallet: it shows the install link and
    the `pnpm id:attest` fallback.
45. **Each attestation is anchored on chain, and the anchor never gates the door.** After a successful attest, the
    route schedules (Next `after`) one RegisterData tx from the facilitator sponsor with the CBOR text
    `herald:attest:v1:<badge>:<sha256 of the presentation JSON>` (about 104 bytes, cap 256). Anyone can recompute the
    hash from `/api/id/attestation/<badge>`, which shows the expected data. The tx is stored only if the row is still
    the attestation that was anchored. If it fails, the row says "anchor pending" and the next successful re-check
    (at most every 10 minutes per instance) schedules it again. Sponsored payments use the payer's nonce, not the
    sponsor's, so an anchor can't collide with a settle. `pnpm anchor:attestations` backfills over the wallet-proxy.
46. **The Dispatch is labelled for what it is, and the door is ready for an outside publisher.** Everywhere it
    appears, the Dispatch says "My own dev log, run as a publisher so you can try the door. It's not a customer."
    Three posts aren't about Herald (building on a phone, testnet faucets, pay-per-crawl for small sites).
    `HERALD_PUBLISHERS` adds a reverse-proxy door per entry at `/api/p/<id>/<path>`: the door decides first, and
    only an admitted (or log-only, or free-tier teaser) request is forwarded to the origin. Origins must be https
    (http for localhost only), paths can't leave the origin, redirects aren't followed, bodies are capped at 1 MB,
    and a dead origin after payment is an error body (the pass covers a retry), never a crash. The Dispatch is the
    built-in entry, served in-process so its articles have no open origin. For a server that doesn't run Herald,
    `remoteCheckEngine()` in the package runs the free checks through the public `/api/check`, enough for log-only.
    No third-party entry is configured; that needs levithefirst's OK.
47. **The path to production is a page built from the doc, and EURR is a labelled quote.** `/go-live` renders
    `docs/GO-LIVE.md` from a file generated at build time (the same step as the articles), and a test checks
    they're byte for byte the same, so the two can't drift. The dated milestones say they're plans; the only fact in
    the table is today's state (no users, no partners). The EURR door is the built-in publisher `dispatch-eurr` on
    the Dispatch's articles: the real door code returns a real x402 402 priced in EURR with the banner, and while
    `HERALD_EURR_ENABLED` isn't `true` any payment or pass header is refused before the engine runs, so it can't
    settle. It has its own resource family (`p.dispatch-eurr:`), so a CCD pass can't be used on it.
48. **herald-door is installable from a tarball, and nothing is published.** The package is named `herald-door`
    (`"private": false`), and the app still imports it as `@herald/door` through a pnpm workspace alias. In the
    repo its entry points are the TypeScript source, so the app needs no build step; pnpm's `publishConfig` swaps
    them for `dist/` (ESM plus `.d.ts`) when packing, and `files` ships only `dist` and the README. There's no
    publish script anywhere. `pnpm check:door-tarball` (also in CI) packs it, runs `npm i ./herald-door-0.1.0.tgz` in
    `packages/door/examples`, compiles the examples against the installed types and imports it in Node. Copy says
    "the herald-door package (in the repo; not npm-published yet)" until levithefirst approves an npm publish.
    (Retired 27 Nov 2026, see #58.)
49. **Badge-less refusals are counted once, and a failed count says so.** Badge-less 403s on `/api/door/<resource>`
    and the publisher doors are counted by the engine (`herald_counters`, lane `refused`, verdict `no_badge`); the
    Dispatch's badge-less 429s are counted by its door hook. The door hooks now skip badge-less 403s, which the engine
    already counted, so a publisher door with no free tier no longer counts them twice. `bumpCounter` and
    `readCounters` used to swallow database errors and fall back to per-instance memory, which on Vercel makes the
    count look stuck; they now log one line (`[counters] … failed, counted in memory on this instance only`, with
    connection strings and Neon hosts cut out). `/api/stats` reads every scope, so it sees all of them.
50. **The agent's money line comes from the tool results, never from the model.** After a run, if no `pay_and_read`
    returned `paid: true` (or a 200 on a pass), the model's summary is replaced with a plain line built from the last
    stopping result ("I didn't pay: the article I asked for ("…") doesn't exist (404).", over budget, refused). With a
    payment, any explorer link that isn't the one the tool returned is cut, and the real one is added if missing.
    `read_index` returns `slugs`, and `quote` / `pay_and_read` refuse an unknown slug inside the tool (`unknown slug,
    pick one of: …`) before any knock. A 404 counts as a wrong pick; two in a row end the run without paying. Runs
    carry `outcome: paid | pass_reused | not_paid`.
51. **The sponsored fee is read in microCCD, and unknown is never zero.** In `@concordium/web-sdk` 12 the summary's
    `sponsor.cost` is a `CcdAmount.Type`, and its `toString()` returns CCD as a decimal (`"4.997954"`). The old
    `settleFacts` read that string as microCCD, so every receipt said "fee Herald sponsored 0.00 CCD" (the sponsor
    address was right, since `AccountAddress.Type` keeps `.address`). `factsFromSummary` now uses
    `CcdAmount.toMicroCcd` and `AccountAddress.toBase58`, `settleFacts` waits up to about 5 s for finalization, and
    a missing, zero or non-numeric fee prints "not readable yet". The unit tests had mocked `settleFacts`, which is
    why nothing caught it; the new test feeds the real SDK types. `pnpm receipts:backfill-fees` (dry run by
    default, `--send` to write) asks the admin route on Vercel to re-read each paid row's fee from the chain.
52. **One run per agent wallet, and a cut-off run stops.** Two overlapping hosted runs signed from the agent wallet
    with the same nonce, and one payment was refused with `preflight_nonce_mismatch`. `/api/demo/llm`,
    `/api/demo/run` (badged and borrowed, the visitors that sign) and `pnpm agent:llm` now take a per-wallet lock: a
    `herald_locks` row with a 90 s TTL (memory without `DATABASE_URL`), held from the first quote to the settle. A
    second run polls for up to 20 s, then answers 409 JSON "Another run is using this agent's wallet right now. Try
    again in a minute." without paying. When the client disconnects (`request.signal`, or the stream is cancelled),
    the run is aborted: the tools refuse any further quote or payment, the model call is cancelled, and an abort
    before the first model answer ends the run as `cancelled`, never as a paid SCRIPTED run. The CLI shares the lock
    through Neon when `DATABASE_URL` is set and says so when it isn't.
53. **The demo badged visitor keeps its pass between runs.** The pass used to live inside one run, so two runs in a
    row paid 7 CCD each (txs `8fb7900b…`, `1ea0b44d…`). `/api/demo/run` now keeps the badged visitor's
    `X-Herald-Pass` server-side (`herald_demo_pass`, memory without `DATABASE_URL`) until its expiry, and `visit()`
    knocks with it first. If the door admits it, the run ends "Pass reused, no new payment"; if it's expired, used up
    or refused, it's forgotten and the run pays once. The door still checks the pass on every use, and the receipts
    keep one paid row per pass.
54. **The two code-only go-live steps are done now, not on 18 Dec.** `pnpm read:mainnet-registry` calls
    `contract_info` with `network: mainnet` on the hosted MCP (HTTPS, read-only, no key): `<10082,0>` and
    `<10081,0>`, as in Concordium's docs, on the same module refs as testnet; the output is
    `docs/evidence/mainnet-registry-2026-11-27.md`. `lib/network.ts` holds both profiles (registry, CIS-8, chain
    id, explorer, wallet-proxy, gRPC host). `HERALD_NETWORK=mainnet` is refused unless `HERALD_MAINNET_ENABLED=true`
    and a sponsor address, export and `HERALD_SPONSOR_FUNDED_CCD` are set, and even then `loadConfig` refuses to
    boot on mainnet in this build: switching is a reviewed code change. `/go-live` marks only those two rows done;
    every later row is still a plan, and the "first outside publisher" line claims no partner.
55. **Two small honesty fixes.** The Anonymous scraper tile on `/` used to say "No run on the current door yet",
    because badge-less requests are counted, not written as receipts. It now shows the counter from `/api/stats`:
    "Turned away to the free tier N times; last at …" (`herald_counters.last_at`, `lastWithoutBadgeAt`). A refusal
    whose facilitator reason is `preflight_nonce_mismatch` now says "Two runs from the same wallet overlapped; this
    payment was not sent." at the door, and older rows that said "The payment didn't check out." are shown with the
    same plain line on `/receipts` and the front page (`lib/reasons.ts`, client-safe).
56. **The paid run's summary is its own tool-less call.** Both hosted LIVE runs on 27 Nov paid, read the article,
    then lost the model's final turn ("took too long", "overloaded"), because one 75 s abort covered the whole tool
    loop and the summary was whatever text was left. Now the loop stops as soon as `pay_and_read` comes back paid
    (or on a pass), with a 60 s budget. The summary is one `generateText` with no tools, grounded only in the tool
    results, 20 s per try: it retries once after 2 s on a busy or timed-out answer, then tries
    `HERALD_LLM_FALLBACK_MODEL` (default `gemini-flash-lite-latest`, Google only, model name only), all inside a
    100 s run budget. No tools means nothing more can be paid. If every try fails, the line comes from the tool
    results and is shown as a result, not an error. Each model turn, tool and summary try emits a `timing` event,
    and the panel shows where the time went.
57. **The hosted AI agent keeps its pass too, and buttons say what they'll cost.** Two hosted runs seconds apart
    paid 7 CCD each. The agent now uses the same server-side pass store as the demo badged visitor (key
    `agent-llm`, shared by `/api/demo/llm` and the CLI through Neon): `pay_and_read` knocks with the stored pass
    first and pays only if it's expired, used up or refused (then it's dropped). A pass reuse says "Pass reused, no
    new payment (bought in tx …)" in the tool result and the summary, linking the tx that bought it. On `/door`,
    with Replay unticked, the Badged tile and the agent button read "Run live (pays 7 testnet CCD)", or "Run live
    (pass reused, no new payment)" when `/api/demo/status` reports a live pass. The Borrowed tile reads "Run live
    (signs a payment Herald refuses)" rather than "pays", because its payment is always refused and no money moves.
58. **herald-door is on npm, so the copy says so (27 Nov 2026).** levithefirst published `herald-door@0.1.0`
    (`latest`, 27 Nov 2026). The copy rule in #48 ("in the repo; not npm-published yet") is retired: `npm i herald-door`
    and the npm link are the primary install everywhere, the tarball is the fallback. `pnpm lint:copy` now fails on
    the stale npm claim (the phrase in `STALE`, scripts/lint-copy.ts) in any tracked file outside `docs/FIX_PROMPT*.md`. The video link has a `<!-- VIDEO_URL -->` marker
    so levithefirst only pastes it. `repository`, `homepage` and `bugs` are in `packages/door/package.json` and ship
    with the next approved version; nothing was published.
59. **The first paint can't contradict the live state.** `/door` was prerendered with `liveModel: false`, so its
    HTML said "No model is configured" on a deployment with Gemini set, and `/` shipped "Counting…" and "No run on
    the current door yet" until the client fetched. Now `/door` renders per request and gets the agent's ready and
    live-model state from env on the server (`agentStatus()`, no network). `/` reads the last runs and the counter
    on the server (`frontDoorData()`, the same functions the APIs use, 1.5 s budget each); if a read runs out, the
    tile says "Loading the last real runs…" or "Loading the live counter…", never an empty state that reads as a
    fact. The smoke compares the raw HTML of both pages with `/api/demo/status` and `/api/demo/last`.
60. **The Anonymous replay has a real row, and a pass reuse links the tx that bought it.** The demo stranger never
    reached the paid door (it gets the free-tier teaser in the `herald-door` lane), so lib/door.ts's "one receipt
    per demo visitor" never ran for it and `/api/demo/last.stranger` was always null. `/api/demo/run` now writes the
    stranger's replay row itself (`demo:stranger`, verdict refused, the badge check carrying the lane), and replays
    show it as FREE TIER / FREE TIER USED, not REFUSED. With no row yet, `/door` shows the same counter line as the
    front page. A pass-reuse replay on `/door` and `/` shows "Pass bought in tx 8f1df1a6…" with the explorer link,
    from the payment check's `boughtIn`.
61. **/go-live in date order, and Done means done.** The intro said "everything dated below is a plan" above two
    rows marked Done, and an 8 Dec row listed two things already finished. The intro now says "Rows marked Done
    have happened, with evidence; the rest is a plan." Rows are sorted by date. Four are Done on 27 Nov with their
    evidence (the three anchor txs, herald-door 0.1.0 on npm, the mainnet registry read, the off-flag mainnet
    config). A "Before judging (by 9 Dec 2026)" block holds only what can still happen, each item saying who it
    waits on. "No users, no partners" stays, and the publisher paragraph links `/publish`.
62. **/publish is for site owners, and the form never sends anything.** The nav had nothing for a site owner
    (Register is for agent owners). `/publish` says, first person, what an owner gets (their payTo, their price,
    receipts under their name, log-only first), shows `herald-door` snippets for Next.js and Express with
    `npm i herald-door`, and has a browser-only form that builds the `HERALD_PUBLISHERS` entry to send back. The
    entry schema moved to `lib/publisherschema.ts` so the form and the server use the same check; a unit test feeds
    the form's output to `parsePublishers` unchanged. No publisher is claimed. Linked from the nav and `/go-live`.
63. **CIS-8 is one click from the default path.** Herald's own badge and the Badged visitor have no linked key, so a
    judge pasting the footer badge never saw the Linked-key step do anything. `/` and `/door` now have a button
    under the badge box, "See a badge with a linked Ethereum key (CIS-8)", that checks agent-llm's badge
    `JyP9Yc3ppgHrG6uzTNRAd` (linked to `0x45108612…03fB` on `<12801,0>`, on chain since 26 Nov). The not-linked
    detail says linking is optional and names that example. No link was added in code; linking the Badged visitor
    is an optional Grok Bot step in HANDOFF.
64. **/prove's click path is tested, and the wallet's answers are plain.** The no-wallet state rendered, but nobody
    had pressed the button without the extension. The smoke (Playwright, no extension) now clicks it and expects
    "I can't find the Concordium Browser Wallet in this browser." within 2 s, the install link and the CLI
    fallback, and no console errors; detection waits 1.5 s. A locked wallet, a declined request and a wallet with
    no testnet identity each get their own message (`lib/walleterrors.ts`). Recording a real wallet proof needs the
    extension and levithefirst's testnet identity: steps in HANDOFF.
65. **/receipts ships less.** The page loaded every column of 25 rows (the full `checks` JSON included) and rendered
    each row twice, once as a phone card and once as a desktop table row: 110 KB of HTML, 8.6 s on a judge's cold
    start. It now renders one responsive list, selects only the columns the list shows plus the failing checks (in
    SQL, `jsonb_array_elements … where status = 'fail'`, which is all the refusal line needs), pages 25 at a time
    with Newer / Older links, and leaves every check to `/receipts/<id>`. A composite index on
    `herald_receipts (at desc, id desc)` is created on first use, like the others; no manual migration.
66. **A mainnet check that moves no money.** `HERALD_CHECK_NETWORK=mainnet` switches only `/api/check` (the free
    steps) to the mainnet Agent Registry through the hosted MCP (`network: mainnet`, HTTPS, read-only), always
    answering 200 log-only JSON with what the door would have done; the paid door, the publisher doors and the agent
    stay on testnet. `lib/mainnetcheck.ts` never imports the door, x402, a wallet, signing or the facilitator, and a
    test walks its import graph to prove it. The person step isn't run on mainnet (Herald's proofs are testnet
    ones), and the result says so. `pnpm check:mainnet-badge [<badge>]` writes
    `docs/evidence/mainnet-check-<date>.md`; Herald has no mainnet badge, so without one it records the registry's
    state (5,501 agents on 27 Nov) and says no badge was checked. The `/go-live` item stays "waiting on Grok Bot"
    until that evidence is committed.
67. **No public receipt says only "The payment didn't check out."** Three public rows did, because `displayReasons`
    only rewrote the nonce-overlap case. Now any generic paid-path line ("didn't check out", "couldn't be settled")
    is replaced with the failing payment, payer or settle check's own cause, from its stored detail and the
    facilitator's code: nonce, signature, payee, funds, amount or quote mismatch, expiry, sponsor, a malformed x402
    header, a reused payment, or "refused by the facilitator (<code>)". An older row with no detail says "The
    payment was refused before anything was sent (no detail was recorded for this older row)." Display only: the
    stored rows and the chain are unchanged.
68. **The EURR quote is visible without a badge.** `curl /api/p/dispatch-eurr/fast-lane` used to answer 403 "No
    badge" with the banner and no price, so a judge never saw the EURR quote. The 403 stays (no badge, no 402), but
    the body now carries `quote: { asset: "EURR", amount: "0.1", amountAtomic, payTo, quoteOnly: true }` and a line
    that a badge comes before the 402, with the same quote in `X-Herald-Quote-*` headers. Payment is still refused
    until `HERALD_EURR_ENABLED=true`. `/go-live`'s stablecoin section links the URL.
69. **The free-tier cap: what I found, and what changed.** From the sandbox, badge-less hits on the live Dispatch
    counted as 2, 2, 2, 1, 0 remaining, and four hits with one fixed `x-forwarded-for` counted 2, 2, 1, 1: never one
    shared count. `/api/stats` says the store is persisted, and no `[counters]` warning was in the runtime logs,
    but `hitWindow` swallowed database errors silently, so a memory fallback couldn't be ruled out either. Vercel
    overwrites `x-forwarded-for` with the real client IP, so a fixed header can't hold the key; a client whose
    egress rotates between a few IPs (this sandbox's seems to) looks like several clients. Changes: the client IP
    now comes from `x-vercel-forwarded-for`, then `x-real-ip`, and only then the first `x-forwarded-for` hop
    (`clientIp` in herald-door's source, used by the door and the rate limits); Neon is the source of truth and a
    fallback to memory logs a line, is counted, and shows on `/api/health` (`checks.counters`); and the Dispatch's
    answers carry `X-Herald-Counter: neon | memory`, so a live check can tell a shared count from a leaking one.
    The published 0.1.0 package still keys on `x-forwarded-for`; the fix ships with the next approved version.
70. **A one-click live test on /door.** Judges wanted the paid path in one press. "Run live test" sends
    `/api/demo/run {visitor: "badged", fresh: true}`: the Badged crawler's pre-funded testnet wallet knocks, Herald
    runs the free badge checks, answers 402 (the event now names the payee and the fee sponsor), the wallet signs a
    sponsored 7 CCD transfer, Herald settles it and grants access. The panel shows the four steps as they stream,
    each with its result, its time and explorer links. `fresh` skips the stored pass so the test always shows a
    real transfer; the pass it buys is still stored for the ordinary Badged tile. The wallet lock and the per-IP
    demo caps still apply.
71. **Every chain value on the site links to CCDExplorer testnet.** `explorerFor()` recognises a 64-hex tx hash, a
    50-character account, a contract written `<index,subindex>` and a badge (CIS-2 token address, decoded
    client-side with a small base58check + LEB128 reader that a test checks against the SDK), and returns the
    verified CCDExplorer URL (`/testnet/transaction/…`, `/account/…`, `/instance/i/s`, `/token/i/s/<tokenId>`; the
    two mainnet registries go to `/mainnet/instance/…`). A "CCDExplorer ↗" link now sits next to these values in
    check evidence, badge-check results (badge and registry), the bring-your-own-badge quote (payTo, fee sponsor),
    receipts (list and detail), the footer badge, `/prove`, `/agents` and `/go-live`.
72. **A curl that shows the raw 402.** `/`, `/door` and the README now carry a copy-paste curl that knocks on the
    live door at useherald.vercel.app with the Badged crawler's badge and no payment, the response it gets (captured
    28 Nov 2026, headers trimmed: `HTTP/2 402`, `payment-required`, the body's `verdict`, `checks`, `x402`), and a
    second one-liner that base64-decodes the `PAYMENT-REQUIRED` header into the x402 terms (exact scheme, 7 CCD,
    payTo, fee sponsor). The live smoke runs the same request and checks the 402 and its terms. The two code samples
    on `/` now use useherald.vercel.app instead of a placeholder host.
73. **/door opens on a passing, CIS-8 linked badge.** The bring-your-own-badge panel now sits under the live test,
    with the AI agent's badge `JyP9Yc3ppgHrG6uzTNRAd` preselected and checked on load. It passes all seven free steps
    live (checked 28 Nov 2026), its Linked-key step reads "Also runs as 0x4510…03fB on Ethereum (CIS-8,
    signature-checked on chain)", and the panel shows the real 402 it would get, so a judge sees a passing badge
    with zero input. Pasting another badge replaces it.
74. **A revoked badge gets a red banner.** Whenever a checked badge comes back revoked (step 3 fails with the
    registry's `Revoked` status), the result shows a red "BADGE REVOKED" banner (`role="alert"`, BRAND.md's seal red
    so it reads red on both themes) saying Herald refuses it before any payment, with the token id and the revoke tx
    on CCDExplorer when the registry gives it. It appears on `/`'s badge check, `/door`'s bring-your-own-badge and
    visitor result (live and replay), the front-page replay and a receipt's detail page.
75. **The how-it-works diagram names x402 and links it.** The Pay row of `/`'s "Badge. Pay. Enter." ledger and the
    README's door diagram now have a short callout: the 402 is plain x402 (HTTP 402 with `PAYMENT-REQUIRED`, version
    2, `exact` scheme; the paid retry carries `PAYMENT-SIGNATURE`), with links to the x402 docs' HTTP 402 page and the
    exact scheme (both checked live on 28 Nov 2026; the GitHub spec file couldn't be reached from the build box, so
    the docs site is the link).
76. **Identity copy: "a real, accountable person stands behind this agent".** The copy used to lead with an age
    ("proved 18+", "over 18"). What matters to a site owner is accountability, so every sentence a person reads now
    says a real, accountable person stands behind the agent, and names the proof once, briefly, as a zero-knowledge
    Concordium ID proof that shows nothing personal. That covers the pages, the step 7 detail, the API's `meaning`
    and `whoStandsBehind`, `/prove`, the articles, the README and the public docs (Encode copy, submission, demo
    script, register guide, go-live). The cryptographic statement is unchanged (a `dob` range on the account
    credential, still in the evidence and the technical tables), and a test fails if "18+", "over 18", "eighteen"
    or "adult" comes back into public copy.
77. **Redesign 3: the door and the verdict.** The site is rebuilt around one component, the verdict stage
    (`components/VerdictStage.tsx`): a door frame, three to five mono check lines that end in yes or no, then
    ADMITTED or REFUSED in serif. The landing page opens on the last real badged run, labelled REPLAY, and the
    stage's lines, verdicts and notes are computed on the server (`lib/stageitems.ts`), so the browser only switches
    between them; that, plus a CSS-only language toggle on the code panel, keeps the landing page's first-load JS
    below what it was. Lines come only from real check rows (`lib/verdictlines.ts`, tested); nothing is filled in.
    `/door` keeps every state it had (live and replay runs, free tier, throttled, pass reuse, the revoked banner, the
    real agent, bring your own badge) and puts the live test on a 56px button docked under the thumb on phones.
    Seal red is now kept for REFUSED, the mark, the one primary button and focus rings; the old status greens and
    ambers map to ink. Rules, type scale and motion are in `docs/BRAND.md`, the copy edits in `docs/REDESIGN.md`.
78. **/register, the owner check on /prove, and honest explorer links.** A visitor can now get a badge of their own
    from the browser: `/register` connects the Concordium Browser Wallet (testnet only), and the wallet signs two
    registry transactions from the visitor's own account, which pays the fee (register, then `setAgentURI` with the
    card that names the badge). Herald signs nothing, holds no key and pays nothing here. The server only builds the
    transactions with the registry's own builders, and refuses to hand one to the wallet unless it is a testnet call
    to the registry, on the expected entrypoint, from the asking account, and unless the module schema reproduces the
    builder's bytes exactly. Cards are stored as built (insert only, under a random id) and served byte for byte at
    `/api/vcards/<owner>/<id>`, because the chain pins their SHA-256; a new version gets a new id, so a pinned card
    can't be overwritten. Step 2 takes the owner from the registry, never from the browser. Nothing in the proof
    check changed: `/api/id/attest` still requires the proof's credential to sit on the badge owner's account.
    `/prove/<badge>` now compares the connected account with the owner before it asks the wallet for a proof, and if
    they differ it says so and links to `/register` instead; that is a courtesy, the server check is the real one. A
    bare `/prove` is a real page. In check evidence a 64-hex value is linked as a transaction only when its key says
    it is one: the card hash is plain text and the proof's block links to `/block/` (CCDExplorer answers 200 for any
    path, so I checked in a browser that `/transaction/<block hash>` says "Can't find the transaction").
79. **A follow-up copy and data pass.** (1) The Badged replay shows the latest paid admission (the run that
    settled a 7 CCD payment, `f37c09e9…`), not the pass reuse that follows it in the same run; a fresh deployment falls
    back to a pinned copy of that exact real receipt (`lib/pinnedpaid.ts`). (2) The identity claim is worded one way
    everywhere a visitor reads it: "a real person, over 18, birthday never shown". This reverses decision 76's move
    away from the age: the proof statement is a `dob` range, so "over 18" is exact, and saying it plainly is more
    honest than a softer word. The copy test now pins that phrase and bans any other age wording. (3) The free check
    is described as showing a badge is valid, not that the caller owns it; only the paid door proves ownership, because
    the payment is signed by the badge's wallet. (4) `remoteCheckEngine` is described as log-only; the paid lane today
    is a publisher door at `/api/p/<slug>`. (5) In GO-LIVE, the publisher gets the full price, Herald pays the fee and
    earns nothing, and a mainnet fee is a plan. (6) The check count on `/door` comes from `STEP_ORDER` (11), not a
    typed number. (7) The private prompts and drafts moved out of the repo; they remain in git history.
