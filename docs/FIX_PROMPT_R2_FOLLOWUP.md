# Herald: follow-ups from Grok Bot's round-2 live run and round-3 judging

Same rules as `docs/FIX_PROMPT_R2.md`. Branch `ccr-fa6a4ebd-3qac2c`, one commit each (`r2f(1)` … `r2f(6)`), push after each, in this order: r2f(1), r2f(4), r2f(2), r2f(3), r2f(5), r2f(6). Evidence: `docs/evidence/e2e-2026-11-27-r2.md`. Why: round-3 judging (8 panels, 0 YES) ranked the agent's false payment claim, the 0.00 fee on receipts and the nonce collision as the top fixable trust failures a judge would click into on the live site. No AI Gateway, no credit card, no npm publish, no mainnet transaction, nothing public.

## r2f(1). The agent's summary must never claim a payment that didn't happen (honesty bug)
A LIVE CLI run with Ollama `qwen2.5:3b` asked for a made-up slug (`payment-summary`) three times, got `404` on every `quote` and `pay_and_read`, paid nothing, then wrote: "I paid 7 CCD and read the article". The tx list was empty.
- After the run, check the summary against the tool results: if no `pay_and_read` returned `paid: true` (or a pass reuse with `status: 200`), replace the summary with a plain line built from the results ("I didn't pay: the article I asked for doesn't exist (404)." / "…the price was over my budget." etc.) and mark the run `outcome: "not_paid"`. Never show an explorer link that isn't in a tool result.
- Treat a `404` from `quote` or `pay_and_read` as a wrong pick for the "model got lost" rule (two in a row ends the run honestly, without paying).
- In the tool description and the `read_index` result, make the valid slugs explicit (`"slugs": [...]`), and reject unknown slugs in the tool itself with `{ error: "unknown slug, pick one of: …" }`.
- Accept: a test with a mocked model that requests a wrong slug and then claims payment; the final summary says no payment and no explorer link appears.

## r2f(2). One agent run per wallet at a time (nonce collision)
Two hosted `/api/demo/llm` runs overlapped (one request was cut off client-side but kept running on the server). Both signed from the agent-llm wallet with the same nonce, and one payment was refused at step 9 with `preflight_nonce_mismatch` before the model retried.
- Take a short per-wallet lock (Neon row or advisory lock, 90 s TTL) around quote → sign → settle in `/api/demo/llm`, `/api/demo/run` and the CLI. A second run waits up to 20 s, then answers JSON "Another run is using this agent's wallet right now. Try again in a minute." (409), without paying.
- When the client disconnects (`request.signal` aborts), stop the run before any further quote or payment, and never fall back to SCRIPTED after an abort. A cut-off LIVE run must not turn into a paid SCRIPTED run.
- Accept: a test that two concurrent runs never sign with the same nonce; the second gets 409 or waits. A test that an aborted run makes no payment after the abort.

## r2f(3). Demo badged visitor: reuse the pass across runs
Two back-to-back `/api/demo/run {"visitor":"badged"}` calls paid 7 CCD each (txs `8fb7900b…`, `1ea0b44d…`), because the pass lives only inside one run. HANDOFF expects the second run to be admitted on the pass with no new tx.
- Keep the demo badged visitor's `X-Herald-Pass` server-side (Neon, until it expires or runs out) and use it on the next run; the UI shows "pass reused, no new payment". The receipts still show one paid row per pass.
- Accept: a test with two runs inside 15 minutes → one payment.

## r2f(4). Receipts must show the real sponsored fee (they show 0.00 CCD)
Every paid receipt on `/receipts` reads "fee Herald sponsored 0.00 CCD · net to publisher 7 CCD, net cost to Herald 0.00 CCD". The chain disagrees: tx `b34c9f11ba39723aaa18c1427bb7c2c0bfb68c46dd8b092726c41410f0d88d5f` has `sponsor.cost = 4997954` microCCD (wallet-proxy `v0/submissionStatus`), paid by sponsor `3Psi9vUQ…`.
- Likely cause, in `lib/chain.ts` `settleFacts`: in `@concordium/web-sdk` 12 the summary's `sponsor.cost` is a `CcdAmount.Type` (not a bigint) and `sponsor.sponsor` is an `AccountAddress.Type`, but the code casts them to `bigint` / `{ address }` and calls `.toString()`. Use `CcdAmount.toMicroCcd(...)` and `AccountAddress.toBase58(...)`. The unit tests mock `settleFacts`, so nothing caught it. Confirm the real cause before you change it.
- Unknown is not zero: if the fee can't be read, the line says "fee: not readable yet", never "0.00". If the summary isn't finalized yet when the receipt is written, retry for a few seconds or backfill the fee on a later read.
- Backfill the existing paid rows in `herald_receipts` from the chain (script `pnpm receipts:backfill-fees`, dry-run by default). Grok Bot runs it with `--send` on Vercel, since the box has no gRPC.
- Accept: a unit test that feeds `settleFacts` a summary shaped like the real SDK object (`CcdAmount`, `AccountAddress`) and gets `"4997954"` and the sponsor's base58 address. Live: a new paid receipt shows about 5.00 CCD.

## r2f(5). Pull the code-only go-live steps forward, before 9 Dec
Path to production is still the weakest criterion (median 5). Every date on `/go-live` falls after judging. Two steps need no money and no mainnet transaction, so do them now:
- Read the mainnet CIS-8004 and CIS-8 registry addresses through the hosted MCP (`contract_info` with `network: mainnet`, HTTPS, read-only). Check them against `<10082,0>` and `<10081,0>`, and commit the result as `docs/evidence/mainnet-registry-<date>.md`.
- Add a `HERALD_NETWORK=mainnet` config behind a flag that stays off (registry, chain id, explorer, wallet-proxy). Add a test that the flag off means testnet, and that mainnet refuses to start without a funded-sponsor env.
- On `/go-live`, mark those two rows as done with the date and a link to the evidence. Leave every later row as a plan. Add one line saying what a first outside publisher gets: their own payTo, their own price, receipts under their name, and log-only mode first. Make no claim of any partner.

## r2f(6). Small honesty fixes on the front page and receipts
- The Anonymous scraper tile always says "No run on the current door yet", because badge-less requests are only counted. Show the counter instead: "Turned away to the free tier N times; last at …" from `/api/stats`.
- On `/receipts`, a refused row whose reason is `preflight_nonce_mismatch` should say plainly: "Two runs from the same wallet overlapped; this payment was not sent." Don't call it "The payment didn't check out."

Then update `docs/HANDOFF.md` and push.
