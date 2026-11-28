# Herald test log

How each acceptance check is run, and its latest result. Newest milestone at the bottom.

## M0 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Install | `pnpm i` | green |
| Typecheck | `pnpm typecheck` | green |
| Lint | `pnpm lint` | green |
| Unit tests | `pnpm test` | green (config refuses mainnet, secret scanner rules) |
| Build | `pnpm build` | green |
| Secrets | `pnpm check:secrets` | green |
| Brand | `pnpm brand:check` | green (all 10 files derived from levithefirst's `herald-logo.png`) |

## M1 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Live contract_info | `pnpm tsx scripts/mcp.ts contract_info` | `CIS-8004 registry <12802,0>, CIS-8 <12801,0>` |
| Live tools/list drift | `pnpm tsx scripts/mcp.ts tools` | 41 tools, drift check OK |
| Refusal reasons on fixtures | `pnpm test` (`test/badge.test.ts`) | every reason covered: no badge, not a badge, untrusted registry, wrong chain, no agent (200 and 404), revoked (200 and 409), registry down, card swapped, own re-hash mismatch, card unreadable, no identity, chain skip |
| Live `/api/check/JyP9TtQC3HCNrTYR3sc2T` | `curl localhost:3200/api/check/...` on `next dev` | `403 refused`, step 4 "The agent's card was changed after it was registered." |
| Live `/api/check/JyP9YSCVSSoVnymrwPth6` (someone else's valid agent) | same | `200 pass`, steps 1 to 5 pass, step 6 `skip` (sandbox has no gRPC) |
| Live revoked `JyP9U6SVHZgayqA5XfHfA` | same | `403`, step 3 "revoked by its owner" |
| Live untrusted `KLLYYkKhESVcDPjy7nGZh` (contract 9999) | same | `403`, step 2 "registry I don't trust" |

## M2 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| sign-and-send dry run, no key | `CONCORDIUM_NETWORK=testnet pnpm tsx scripts/sign-and-send.ts --file <recorded build_register> --dry-run` | contract `<12802,0>`, entrypoint `register`, max energy 30000, parameter 78 bytes |
| Scripts refuse non-testnet | `pnpm tsx scripts/sign-and-send.ts …` without `CONCORDIUM_NETWORK` | exit 2, "Refusing to run" |
| Update tx builds + signs with a throwaway key (not sent) | `pnpm test` (`test/signing.test.ts`) | green; mainnet payloads and other contracts refused |
| Card is ERC-8004 + A2A, badge only in extensions, no trailing newline | `pnpm test` (`test/card.test.ts`) | green |
| Served bytes == file bytes | CI-only sample card, `next start`, `pnpm tsx scripts/verify-served-cards.ts http://localhost:3100` | `/cards/ci-sample-v0.json` and `/.well-known/agent-card.json` both hash `a509fd57…` = file |
| Live registration | Grok Bot, `docs/REGISTER.md` | waiting on accounts |

## M3 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Four visitors through the real door code (fake facilitator) | `pnpm test` (`test/door.test.ts`, `test/visitor.test.ts`) | Stranger 403 step 1, no payment asked; Revoked 403 step 3; Borrowed 403 step 8, settle never called; Badged 200 with tx hash, explorer links, fee 0 |
| Real `@x402/concordium` client + real facilitator verify (all 9 rules, ed25519 sender signature) + binding hooks, gRPC faked with throwaway keys | `pnpm test` (`test/x402-integration.test.ts`) | Badged admitted and submitted once; Borrowed (validly signed by the stranger) refused at step 8, nothing submitted; spoofed sender (stranger's key, agentWallet's address) rejected with `invalid_sender_signature`, nothing submitted |
| Replay of a used PAYMENT-SIGNATURE | `pnpm test` | 403, facilitator not called again |
| Amount/payee tampering | `pnpm test` | 403 "The payment didn't check out", verify never called |
| Binding hooks on the real `x402ResourceServer` | `pnpm test` | verify aborts with `payer_not_agent_wallet`, settle throws, nothing settled |
| Live door, no badge | `curl localhost:3100/api/door/headline` on `next start` | 403 refused step 1, receipt written (in-memory, `persisted: false`) |
| Live door, valid badge, no sponsor key | same with `X-Agent-Badge: JyP9YSCVSSoVnymrwPth6` | steps 1 to 5 pass, 6 skip (no gRPC in sandbox), 7 fail: 503 "payment desk isn't configured yet". Never a free pass. |
| Live four-visitor run on testnet | `CONCORDIUM_NETWORK=testnet pnpm e2e:testnet https://<preview>/api/door/headline` | waiting on Grok Bot (accounts, keys, deployment) |

## M4 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Pages render, no horizontal scroll at 412 px | `SCREENSHOT_BASE=http://localhost:3100 pnpm tsx scripts/screenshots.ts` | `/`, `/door`, `/receipts`, `/agents` at 412×915 and 1440×900, all ok (also runs in CI, uploaded as artifacts) |
| `/door` streams a live run in a browser | Playwright at 412×915, click "Stranger" | checks stream in, verdict REFUSED "No badge. Nobody has vouched for this agent." |
| Unconfigured visitors | click "Badged" without keys | plain message, no env var values shown |
| Lighthouse mobile (local `next start`, sandbox CPU) | `npx lighthouse@12.8.2 … --only-categories=performance,accessibility,best-practices,seo` | Accessibility 100, Best practices 96 to 100, SEO 100 on all four pages. Performance 83 to 94 and noisy run to run on this shared CPU (same page 84 then 91). Re-measure on the Vercel preview; see HANDOFF. |
| No secret values in the client bundle | build with dummy secret env values, grep `.next/static` | clean (also a CI step) |
| Live four-visitor run from the `/door` buttons | Vercel preview with keys | waiting on Grok Bot |

## M5 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Banned-words lint over README and docs | `pnpm lint:copy` | OK, 11 files |
| Character limits | Python `len()` | Encode description 219/280; X launch post 267/280 counting the link as 23 |
| README claims backed by a link or file | manual pass | every Concordium piece links to its file; live links marked pending, not invented |

## M6 (26 Nov 2026), after the three judging rounds

| Check | Result |
|---|---|
| `pnpm typecheck && pnpm lint && pnpm test` | green, 68 tests (new: paid door refuses when step 6 can't pass) |
| `pnpm build` (now runs `prebuild` → `check-registry`) | "testnet CIS-8004 registry <12802,0> is trusted", build green |
| Screenshots 412×915 and 1440×900 | 8/8 ok, no horizontal scroll |
| `pnpm lint:copy` | OK, 12 files |

## M7 (26 Nov 2026), clean clone

| Check | Result |
|---|---|
| `git clone` into a temp dir, `pnpm i --frozen-lockfile && pnpm build && pnpm test` | green, 68 tests |
| `pnpm check:secrets --history` (regex scan of every file in all 9 commits; gitleaks has no npm package and Docker isn't available here) | OK, no secrets |
| `pnpm brand:check` | OK, 10 files, none placeholder |
| Lighthouse mobile (Vercel preview, Thu 26 Nov) | same command against the preview | Performance 98 to 99, Accessibility 100, Best practices 100 (`/agents` 96, fixed: code blocks 11.4 px → 13 px), SEO 66 only because Vercel sends `x-robots-tag: noindex` on previews. |

## Fix 1, Concordium ID proof at step 6 (26 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/idproof.test.ts`) | request building (incl. leap day), parsing a real presentation fixture, every binding failure (wrong badge in ResourceID, unknown/expired/reused nonce, stale/unfinalized/unknown block, credential not on owner account, weak statement), attest flow (stored, single use, nonce for another badge, on-chain failure, chain down = 503), step 6 source (none, expired, owner changed, re-verify failed, re-verify unknown) |
| Live `/api/check/JyP9YVUwEXJHHMVD1FZNJ` on `next dev` before any attestation | steps 1 to 5 pass, step 6 refuses "Nobody has proved a real person stands behind this badge yet." |
| `pnpm id:attest` from the sandbox with a throwaway seed | challenge issued, 3.1 KB proof built, attest answered 503 (no gRPC here). The real run is Grok Bot's HANDOFF step 4. |

## Fix 2, `@herald/door` and the pay-per-crawl API (26 Nov 2026)

| Check | Result |
|---|---|
| `pnpm typecheck:door` (README snippet and Express example compile) | green, also a CI step |
| `pnpm test` (`test/door-package.test.ts`, `test/articles.test.ts`) | engine gets price, payTo and resource; lanes and headers; Next and Express adapters; 404 JSON; logging failures never change the answer; five articles, slug path tricks refused, teaser vs full text |
| Live on `next start`: `GET /api/crawl` | index with five articles and price |
| Live: badged `GET /api/crawl/payer-binding` with the real badge `JyP9YVUwEXJHHMVD1FZNJ` | steps 1 to 5 pass against testnet, step 6 refuses until the owner proves 18+ |

## Fix 3, fast lane and log-only (26 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/fast-lane.test.ts`) | free tier counts per IP, teaser then 429 with Retry-After and a fast-lane body; bad badge refused (never free tier); valid badge refused at payment still counts as valid; log-only never blocks and records every decision; engine error in log-only still serves; report math (share of all and of badged traffic, empty week = 0%) |
| Live, anonymous ×4 on `/api/crawl/payer-binding` | 200 free, 200 free, 200 free, 429 throttled with `Retry-After` |
| Live `/api/crawl/report` | counts the four requests by lane, 0% valid badge |
| Live, `HERALD_DOOR_MODE=log-only`, revoked badge | 200 with the content, `x-herald-would: refuse` |

## Fix 4, MCP, the AI agent, CIS-8 and the Linked-key step (26 Nov 2026)

| Check | Result |
|---|---|
| Hosted MCP with the official client (`StreamableHTTPClientTransport`) against `next start` | lists `herald_check_badge`, `herald_quote`, `herald_submit`, `herald_receipts`; live quote and check against testnet work |
| Local stdio MCP door with `StdioClientTransport` | lists `knock_and_pay`, `whoami` |
| `pnpm test` (`test/llmagent.test.ts`) | no key: SCRIPTED fallback runs the real steps and pays once; budget refusal; real Mistral provider returning 401 falls back to SCRIPTED; mocked live model calls read_index, quote, pay_and_read and summarizes; the tool caps payment at the budget |
| `pnpm test` (`test/badge.test.ts`) | Linked key: not linked (pass), linked and active (address shown), account mismatch, revoked, gone; compressed and uncompressed keys give the same Ethereum address |
| Live `/api/check/JyP9YQ1XaPoe8jJNXF1pK` (token 1519, someone else's agent with a real CIS-8 link) | step 6 "Also runs as 0x452e…662C on Ethereum (CIS-8, signature-checked on chain)." |
| `pnpm cis8:link -- --dry-run` with a throwaway Ethereum key | live registry accepted the EIP-191 signature; payload `CIS-8.registerExternalKey` on `<12801,0>`, 238 bytes |
| `POST /api/demo/llm` with no agent wallet | 503 JSON "The AI agent isn't set up on this deployment yet", no crash |

## Fix 5, honest price, pass, stablecoin switch (26 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/pricing-pass.test.ts`) | default 7 CCD ok; below floor × 1.2 refused (6.24 CCD boundary); EURR needs an atomic price; honest paid line; pass verify (tampered, wrong secret, expired, wrong scope, wrong badge), use counting and running out; pay once then reuse with no new settlement; pass dies on revocation; crawl pass doesn't open the headline door; used-up pass refused; price guard closes the paid door before a 402; EURR 402 asks for the PLT |
| Live e2e with pass reuse | `pnpm e2e:testnet $BASE/api/crawl/payer-binding` now prints a fifth row, "badged (pass reuse)"; waiting on Grok Bot |

## Fix 6, stable card URL (26 Nov 2026)

| Check | Result |
|---|---|
| `pnpm repin:all -- --base https://useherald.vercel.app --check-against http://localhost:3100` (dry run, `next start`) | three planned `CIS-8004.setAgentURI` updates (herald 1525, visitor-badged 1524, visitor-revoked 1523 marked REVOKED) with their v3 hashes, served bytes match for all three; agent-llm reported as not registered yet with its v1 card URL on the base |
| `pnpm tsx scripts/verify-served-cards.ts http://localhost:3100` | 11 served cards hash-identical to their files (v1, v2 and v3 all still served) |

## Fix 7, receipt-log flooding (26 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/flood.test.ts`) | 50 badge-less requests write 0 receipt rows and bump the counter 50 times; a badged refusal is still a receipt; the demo's badge-less visitor keeps its replay row; replay for all four visitors resolves after a 1000-row flood; cursor pages walk the log with no repeats; fixed windows count per key; `apiLimit` answers 429 JSON with `Retry-After` |
| Live on `next start`: 61 anonymous requests to `/api/door/headline` | 61st is `429`, `retry-after: 30`, JSON `rate_limited`; `/api/receipts` still empty (no rows written for badge-less refusals) |
| Live `/api/demo/last?visitor=badged` with an empty store | the pinned first paid admission `bf32ec8e…a989` |

## Fix 8, front door, BYO badge, copy and Tester's bugs (26 Nov 2026)

| Check | Result |
|---|---|
| `SMOKE_BASE=http://localhost:3100 pnpm test:smoke` (Playwright, also a CI step) | 12/12: JSON 404, B-7 `/api/check/` JSON 400, malformed badge JSON 400, B-2 unencoded CAIP-19 path and `?badge=`, B-3 step-1 source "URL path"/"query", `/` counter and REPLAY, B-6 "Paste a badge first", BYO badge shows 402 or a clear refusal, B-4 only the badged crawler pays, `/receipts` at 390 px no horizontal scroll, B-5 "0. Accounts" |
| Screenshots 412×915 and 1440×900 | no horizontal scroll on any page |
| `docs/ENCODE-COPY.md` | numbered list fixed (six steps, no orphan), description 227/280 characters |

## r2(1), AI agent crash and label (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/llmagent.test.ts`) | no provider → SCRIPTED only; provider 402 on first call → SCRIPTED with "no budget", LIVE never shown; live success shows LIVE before any tool runs; live failure after paying stays LIVE, shows the error, one payment; second provider used when the first fails; budget cap; each tool returns `{ error }`; no event or result contains `/var/task`, `ENOENT`, `node_modules` or a stack frame |
| `pnpm build && pnpm start` with `content/` removed, `curl -X POST /api/demo/llm` (no wallet) | `503` JSON "The AI agent isn't set up on this deployment yet…"; `/api/crawl`, `/api/byo`, `/api/crawl/payer-binding` all 200 with no runtime article reads |

## r2(2), bring your own badge and JSON errors everywhere (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/jsonerrors.test.ts`) | a crash with an ENOENT path becomes 503 JSON with no path, `ENOENT` or stack (also in the log line); a registry failure is 502; normal responses pass through |
| `SMOKE_BASE=http://localhost:3100 pnpm test:smoke` | 16/16, new: `/api/byo` 200 JSON with the free steps (short and CAIP-19), `/api/demo/llm` without a wallet is JSON not 500, `/api/stats` and `/api/mcp` answer |
| `pnpm test:smoke:live` against `https://useherald.vercel.app` | Grok Bot, after the redeploy (HANDOFF); also requires steps 1 to 7 and the 402 terms from `/api/byo` |

## r2(3), fail closed on ZK re-verification (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/failclosed.test.ts`, `test/idproof.test.ts`) | `reverified: null` refuses on the knock (no 402), on a signed payment (verify and settle never called) and on pass reuse; the free check shows the person step as `skip` and verdict `warn`; a re-verified proof passes; only a successful re-verify is cached |

## r2(4), presentation debt (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/links.test.ts`, `test/presentation.test.ts`) | no stale preview links outside history files; spread line from the settle result (and "not readable yet" when it isn't); a schema-1 row is never returned as a replay |
| `pnpm test:smoke` | new check: every `/api/demo/last` row is on the current door's schema and the old 1 CCD admission is no longer pinned |

## r2(5), a real LLM agent with no card (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/llm-providers.test.ts`), real local HTTP server speaking OpenAI-compatible chat | Ollama-style run: read_index → quote → pay_and_read → summary, LIVE with the configured label, one payment; 402 and 401 providers fall back to SCRIPTED before paying; 503 "high demand" retried once then LIVE; a model calling a non-existent tool twice ends "the model got lost" without paying; env parsing (google then mistral, nothing configured, openai-compatible without a base URL is skipped) |
| `pnpm agent:llm` with Ollama `qwen2.5:3b` on the box | Grok Bot (HANDOFF); prints the provider label it actually used |

## r2(6), prove it with the Concordium Browser Wallet (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/idlegacy.test.ts`, 11 tests) on `test/fixtures/legacy-vp-visitor-badged.json` | fixture parses (one account credential, dob range, no value revealed); challenge derived from nonce and badge; a bound proof is stored as `web3id-v0`; refused: fixed test challenge, proof made for another badge, wrong owner, expired nonce, unknown nonce, reused nonce, failed chain check (nothing stored) |
| `pnpm test:smoke` (Playwright, 390 px) | `/prove/<badge>` renders the two-line explanation; clicking the button with no wallet shows the Chrome Web Store link and the `pnpm id:attest` fallback; no horizontal scroll |
| A real wallet proof on `https://useherald.vercel.app/prove/<badge>` | Grok Bot or levithefirst with the Browser Wallet (HANDOFF); the verify step needs gRPC, so Vercel only |

## r2(7), attestation anchors (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/anchor.test.ts`, 7 tests) | payload is `herald:attest:v1:<badge>:<sha256>` as CBOR text, under 256 bytes; anything over 256 is refused before a tx is built; a failed or rejected send leaves the row pending, a later success stores the tx; a stale anchor never lands on a newer attestation; step 7 passes with no anchor and schedules a retry, even if the retry throws; an anchored row doesn't retry |
| `pnpm anchor:attestations -- --dry-run true` | lists the rows and payloads, sends nothing |
| Backfill of the existing attestations | Grok Bot, `pnpm anchor:attestations` over the wallet-proxy (HANDOFF) |

## r2(8), an honest Dispatch and a door for outside publishers (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/publishers.test.ts`, 10 tests, a real local HTTP origin) | admitted request is forwarded and the origin's body returned; refused, unpaid (402) and unbadged requests never hit the origin; each publisher is asked to pay its own payTo at its own price, receipts say `publisher:<id>`; log-only never blocks (bad badge and no badge both served, `x-herald-would` says what would have happened); free-tier teaser cut from the origin, then a 429 that doesn't reach it; a 404 or dead origin after payment is an error body; `..` and encoded slashes can't leave the origin; `HERALD_PUBLISHERS` parsing (Dispatch always present, bad origins, duplicates and bad payTo skipped with a warning); `remoteCheckEngine` in log-only records pass / refuse / unknown and never blocks |
| `pnpm lint:copy` | now also covers `content/articles/*.md` (22 files) |
| `pnpm typecheck:door` | compiles `packages/door/examples/express-outside.ts` |

## r2(9), going live, and the EURR quote door (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/eurr-door.test.ts`, 3 tests, the real door with a local facilitator) | the 402's `PAYMENT-REQUIRED` asks for `EURR`, `100000` atomic units, to the publisher's payTo on the testnet network, with the banner and `X-Herald-Quote-Only`; a signed payment and a pass are both refused with `quote_only` and the facilitator's settle count stays 0; with `HERALD_EURR_ENABLED=true` and a custom price the same door settles once under `p.dispatch-eurr:` |
| `pnpm test` (`test/golive.test.ts`, 3 tests) | `/go-live` source equals `docs/GO-LIVE.md`; milestones from 27 Nov 2026 to 31 Jan 2027 written as plans, partner slot open, price, abuse and grants sections present; the renderer doesn't pass HTML or `javascript:` links through |
| `pnpm test:smoke` | `/go-live` at 390 px with no sideways scroll; the EURR door shows the banner and refuses a payment header |

## r2(10), herald-door installs from the packed file (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm check:door-tarball` (CI step) | packs `.pack/herald-door-0.1.1.tgz` (dist/index.js, dist/index.d.ts, README, LICENSE, package.json pointing at dist), `npm i ./herald-door-0.1.1.tgz` in `packages/door/examples`, `tsc` compiles all three examples against the installed types, Node imports `heraldDoor`, `remoteCheckEngine`, `MemoryFreeTierCounter` |
| `pnpm typecheck:door`, `pnpm test` | the app and tests still import `@herald/door` (workspace alias to the source) |
| npm publish | not done, no publish step (needs levithefirst's OK) |

## r2(11), badge-less counter (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/badgeless-counter.test.ts`, 5 tests, the real route handlers) | two badge-less knocks on `/api/door/headline` raise `/api/stats` `refusedWithoutBadge` by exactly 2; same for `/api/crawl/<slug>` and for the no-free-tier publisher door (counted once, not twice); the warning line has no password, URL or Neon host; with an unreachable database the warning is emitted |
| `pnpm test:smoke` (and `test:smoke:live` against useherald) | two badge-less knocks on `/api/door/headline` raise `refusedWithoutBadge` by at least 2 |

## r2f(1), the agent never claims a payment that didn't happen (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/agent-honesty.test.ts`, 4 tests, mocked model) | the model asks for `payment-summary`, then writes "I paid 7 CCD" with a made-up explorer link: the run is `not_paid`, the summary is "I didn't pay: the article I asked for ("payment-summary") doesn't exist (404). No money moved.", no explorer link anywhere, and nothing knocked on the door; two 404 picks in a row end as "got lost" with no payment; `read_index` returns `slugs`; with a real payment only the real link survives |

## r2f(4), the real sponsored fee on receipts (27 Nov 2026)

| Check | Result |
|---|---|
| Cause | confirmed: `String(CcdAmount.fromMicroCcd(4997954n))` is `"4.997954"` (CCD), which the old code divided by 10^6 again |
| `pnpm test` (`test/settle-fee.test.ts`, 7 tests) | a summary built from real `CcdAmount` and `AccountAddress` objects gives `"4997954"` and `3Psi9vUQ…`; odd shapes give null, not zero; `settleFacts` waits for finalization; the receipt line reads "fee Herald sponsored 5.00 CCD", and null / "0" / garbage read "not readable yet"; the backfill's dry run changes nothing, `--send` rewrites only the 0.00 row, and a fee the chain can't give leaves the row alone |
| Live | Grok Bot: `pnpm receipts:backfill-fees -- --base https://useherald.vercel.app --send`, then a new paid receipt (HANDOFF) |

## r2f(2), one agent run per wallet, and aborts stop paying (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/wallet-lock.test.ts`, 5 tests, a small fake chain where signing reads the account nonce and a settle bumps it) | without the lock two overlapping runs sign with the same nonce (the bug); with the lock and no wait the second run gets the busy message and only one payment goes out; with a wait, three runs sign with nonces 1, 2, 3; aborting right after the quote means no payment after the abort and no SCRIPTED label; aborting before the model answers ends the run `cancelled` with nothing signed |

## r2f(3), the demo badged visitor reuses its pass across runs (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/demo-pass.test.ts`, 3 tests, the real door with passes and a local facilitator) | two `visit("badged")` runs inside 15 minutes settle once; the second is admitted on the saved pass (`passReused`, first event `savedPass`); a used-up pass is dropped and the next run pays once; a pass past its expiry isn't offered |

## r2f(5), the code-only go-live steps (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm read:mainnet-registry -- --write docs/evidence/mainnet-registry-2026-11-27.md` (read-only HTTPS) | mainnet CIS-8004 `<10082,0>`, CIS-8 `<10081,0>`, same module refs as testnet: match |
| `pnpm test` (`test/network.test.ts`, 4 tests) | flag off (unset, empty, `testnet`) is testnet and matches the app's constants; mainnet without the flag and a funded sponsor is refused with every missing item named; with all of it, the profile is mainnet but `loadConfig` still refuses to boot; the profile matches the evidence file |
| `pnpm test` (`test/golive.test.ts`) | exactly two rows marked done, dated 27 Nov 2026, with the evidence path; every later row is still a plan; the first-publisher line says the slot is open |

## r2f(6), front page and receipts say what happened (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/honest-labels.test.ts`, 4 tests) | `preflight_nonce_mismatch` is recognised; an old row's "The payment didn't check out." reads "Two runs from the same wallet overlapped; this payment was not sent."; other refusals keep their reason; `/api/stats` gives `lastWithoutBadgeAt` after a badge-less refusal |
| `pnpm test:smoke` | the Anonymous scraper tile reads "Turned away to the free tier N times" |

## r3(1), the live agent finishes its own summary (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/agent-summary.test.ts`, 3 tests, mocked models) | the loop model pays, its summary turns time out twice, the fallback model writes it: `outcome: paid`, the model's summary with the real link, one payment, `timing` events for model, tool and summary; every summary call is made with no tools (the loop has three); when every summary call fails the reworded line ("Paid 7 CCD and read "…" (tx …). The model was too busy to write its own summary, so this line comes from the tool results.") shows with no error event |
| `test/llmagent.test.ts` | the old "live failure after paying" test now expects that result line instead of an error |
| Live | Grok Bot: a hosted LIVE run on `/door` ends with the model's own summary (HANDOFF) |

## r3(2), the hosted agent reuses its pass, and buttons warn before paying (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/agent-pass.test.ts`, 6 tests, the real door with passes) | two agent runs inside 15 minutes settle once; the second is `pass_reused` with `boughtInTx` = the first run's tx and its explorer link; the tool result's note is "Pass reused, no new payment (bought in tx …)"; button labels: "Show last run", "Run live (pays 7 testnet CCD)", "Run live (pass reused, no new payment)", and Borrowed "Run live (signs a payment Herald refuses)" |

## r3(3), herald-door is on npm (27 Nov 2026)

| Check | Result |
|---|---|
| `npm view herald-door` | `0.1.1` is `latest` (published 2026-11-27T20:53:21.495Z); `0.1.0` created 2026-11-27T07:12:37Z |
| `pnpm lint:copy` | new rule: the stale npm claim (`STALE` in scripts/lint-copy.ts) fails in any tracked text file outside `docs/FIX_PROMPT*.md` (checked by adding a scratch file with the phrase: it failed) |
| `pnpm test` (`test/lint-copy.test.ts`) | the stale-claim matcher, any case |

## r3(4), first paint matches the live status (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test:smoke` (raw HTML, no JS) | `/door`: "No model is configured" appears only when `/api/demo/status` says `liveModel: false` (local: no model, so it does); `/`: no "No run on the current door yet" while `/api/demo/last` has runs, and no "Counting…" |
| `pnpm test:smoke:live` | the same two checks against useherald, where Gemini is configured (Grok Bot, HANDOFF) |

## r3(5), the /door replays (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/door-replays.test.ts`, 3 tests) | a demo stranger run through the real `/api/demo/run` handler writes a `demo:stranger` row and `/api/demo/last?visitor=stranger` is non-null, shown as FREE TIER; a pass-reuse row gives its `boughtIn` tx; the front page renders "Pass bought in tx 8f1df1a6…" with the explorer link |
| `pnpm test:smoke` (Playwright) | `/door` with Replay ticked: Anonymous never says "No real run yet"; Badged shows a 64-hex tx or "Pass bought in tx" |

## r3(6), /go-live in date order (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/golive.test.ts`, 5 tests) | intro says Done rows happened and never "everything … is a plan"; the plan's rows are in date order, only past rows are Done (four, with the anchor txs, npm link and registry evidence); the Before-judging block's four items each say done or who they wait on; the page is still byte for byte the doc |

## r3(7), /publish (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/publish-form.test.ts`, 2 tests) | the form's entry passes `parsePublishers` with no warning and comes back identical (log-only, 3 free, price in microCCD); bad input gets plain fixes for name, slug, payTo, price and origin |
| `pnpm test:smoke` (Playwright, 390 px) | `/publish` renders with `npm i herald-door`, the form makes an entry, no POST leaves the page, no sideways scroll |

## r3(8), CIS-8 on the default path (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/badge.test.ts`) | the not-linked step 6 detail says linking is optional and names `JyP9Yc3ppgHrG6uzTNRAd` |
| `pnpm test:smoke` (Playwright, live registry) | on `/`, the CIS-8 example button checks agent-llm's badge and the result says "Also runs as 0x4510…" |

## r3(9), /prove without the extension (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test:smoke` (Playwright, no extension) | click "Prove with Concordium Browser Wallet": "I can't find the Concordium Browser Wallet in this browser." within 2 s, Chrome Web Store link, `pnpm id:attest` fallback, no console errors, no sideways scroll |
| `pnpm test` (`test/wallet-errors.test.ts`, 3 tests) | locked, declined and no-identity answers each get their own plain line; other errors keep the wallet's words |
| A real Browser Wallet proof | levithefirst, steps in HANDOFF |

## r3(10), /receipts on a cold start (27 Nov 2026)

| Check | Result |
|---|---|
| Live before the fix (`curl https://useherald.vercel.app/receipts`, from the sandbox) | 110,434 bytes; 2.01 s first, 0.59 s second (the judge measured 8.58 s cold) |
| `pnpm test` (`test/receipts-page.test.ts`, 2 tests) | 60 rows page as 25 / 25 / 10, Older then Newer returns the same pages, the first page has no Newer; list rows carry only failing checks (under half the JSON), and the details view still has all of them |
| `pnpm test:smoke` | `/receipts` HTML at most 60 KB and the second of two loads under 3 s; 390 px no sideways scroll |

## r3(11), mainnet badge check, log-only (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/mainnet-check.test.ts`, 5 tests) | flag off (unset, empty, `testnet`) is testnet; the mainnet check's import graph has no door, x402, wallet, signing, pass or facilitator module; a testnet badge under the mainnet check is refused at the registry step with no quote; `/api/check` with the flag on answers 200 log-only JSON and no `PAYMENT-REQUIRED` even when the registry is unreachable; the person step says it isn't run on mainnet |
| `pnpm check:mainnet-badge` (from the sandbox, read-only) | registry `<10082,0>` on mainnet, 5,501 agents, "Herald has no mainnet badge of its own…"; evidence to be committed by Grok Bot (HANDOFF) |

## r3(12), refusals say their cause (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/refusal-details.test.ts`, 12 tests) | one test per cause (nonce overlap, other nonce, signature, payee, amount, funds, expiry, sponsor, bad x402 header, unknown facilitator code), an older row with no detail (and with a bare `(error)`), and only failing checks speak |

## r3(13), the EURR quote without a badge (27 Nov 2026)

| Check | Result |
|---|---|
| `pnpm test` (`test/eurr-door.test.ts`) | no badge: still 403, body `quote` = 0.1 EURR / 100000 atomic / payee / `quoteOnly: true`, `needsBadge` line, `X-Herald-Quote-Asset/Amount/PayTo` headers, no `PAYMENT-REQUIRED`; the badged 402 and the refused payment tests still pass |

## r3(14), the free-tier cap (27 Nov 2026)

| Check | Result |
|---|---|
| Live repro from the sandbox (before the fix) | five badge-less hits: remaining 2, 2, 2, 1, 0; four with a fixed `x-forwarded-for`: 2, 2, 1, 1 (never a 429); `/api/stats` `persisted: true`; no `[counters]` lines in Vercel runtime logs |
| `pnpm test` (`test/free-tier-cap.test.ts`, 3 tests, the real route) | four badge-less hits with the same `x-vercel-forwarded-for` and a different spoofed `x-forwarded-for` each time: 200, 200, 200, 429 with remaining 2, 1, 0 and the fast-lane explanation; IP precedence Vercel → x-real-ip → first XFF hop; an unreachable database logs a `[counters] hitWindow` line and `counterBackend()` says memory |
| `pnpm test:smoke` | four hits from one client end in a 429; live, every answer must say `X-Herald-Counter: neon` |

## After FIX_PROMPT_R3, live checks from the sandbox (27 Nov 2026)

| Check | Result |
|---|---|
| `/receipts` (25 rows), two loads | before r3(10): 110,434 bytes; after the first r3(10) deploy: 68,659 bytes (1.13 s, 0.19 s); after the short row classes: 55,046 bytes, 1.93 s then 0.90 s |
| Free tier on `/api/crawl/fast-lane` | every answer `x-herald-counter: neon`; remaining 2, 1, 0, 2, 1, 0 then a 429, which is two keys each counted in Neon: this sandbox's egress alternates between two IPs |
| Raw HTML | `/door` has no "No model is configured" (Gemini is set); `/` has no "No run on the current door yet" |

## Judge fixes, 28 Nov 2026 (live on useherald.vercel.app)

| Check | Result |
|---|---|
| "Run live test" on `/door` (the same `POST /api/demo/run {"visitor":"badged","fresh":true}` the button sends) | 8.4 s end to end: badge checks 1 to 7 pass, 402 for 7 CCD to `4dGmvZdx…` with fee payer `3Psi9vUQ…`, signed sponsored transfer finalized in [f37c09e9…](https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9) ("Paid 7 CCD · fee Herald sponsored 5.08 CCD"), then 200 with the article and a pass |
| Explorer links | URL patterns checked live: `/testnet/transaction/…`, `/account/…`, `/instance/12802/0`, `/token/12802/0/<tokenId>` (200), a bad path 404; badge decoding matches the SDK for five badges |
| curl snippet | the live door answers `HTTP/2 402` with a `payment-required` header that decodes to x402 v2, `exact`, 7000000 CCD, payTo and feePayer (captured and in the live smoke) |
| CIS-8 default | `JyP9Yc3ppgHrG6uzTNRAd` passes all seven free steps live; Linked key: "Also runs as 0x4510…03fB on Ethereum"; BYO shows its 402 |
| Revoked banner | `JyP9YUPTJVoMTEFUo5pVZ` on `/` and `/door` shows "BADGE REVOKED" with revoke tx `05f40c7a…` (smoke, live registry) |
| x402 callout | links `docs.x402.org/core-concepts/http-402` and `/schemes/exact` (both 200) |
| Identity copy | `test/identity-copy.test.ts`: no age wording left in public copy |
