# Herald: round-4 judging fixes (one prompt, do all of it)

You are continuing **Herald** in `levithefirst/herald` (private), branch `ccr-fa6a4ebd-3qac2c`. Read `docs/FIX_PROMPT.md` and `docs/FIX_PROMPT_R2.md` (their rules still apply, including the five non-negotiables), `docs/HANDOFF.md`, `docs/DECISIONS.md` and `AGENTS.md` first. Do the fixes in order, one commit each (`r3(1): …` … `r3(5): …`), and push after each one. Anything that needs a key, a signed testnet transaction, a Vercel setting or a human goes into `docs/HANDOFF.md` as an exact command for Grok Bot.

Why: round-4 judging ran Fri 27 Nov 2026, about 9:15 AM WAT, against `cb7da31` / live `673d793`. It came back 0 YES / 9 NO, and the overall median fell from 6 to 5.5. The r2f fixes all held up live, but every panel docked the live AI agent, because the model fails on its last turn after paying. The hosted agent also pays again on each run. Evidence: `docs/evidence/e2e-2026-11-27-r2f.md`. Deadline: Wed 9 Dec 2026, 23:59 UTC.

Rules for this round: testnet only. No AI Gateway, no credit card. No new npm version without levithefirst's OK. No third party contacted, nothing posted.

## r3(1). The live agent finishes its own summary (the judge-facing failure)
Both hosted LIVE Gemini runs on 27 Nov paid and read the article, and then the model failed on its final turn. Run A failed with "the model took too long" (tx `7a380ae9…`) and run C with "the model provider is overloaded right now" (tx `e0ac066a…`). The honest fallback line showed, but a judge sees "the model failed".
- Likely cause, in `lib/llmagent.ts:255`: one `AbortSignal.timeout(75_000)` covers the whole `generateText` run, and the pay → settle → read step uses a big share of it. Nothing is retried after payment, because the 2 s retry only runs before payment. Measure it first: log the time spent in each step, both model time and tool time, into the run's events.
- Give the final summary its own short call. After `pay_and_read` returns `paid: true` (or `via: "pass"`), end the tool loop. Then make one tool-less `generateText` for the summary, grounded only in the tool results and with its own 20 s budget. Retry it once after 2 s on 429/503/timeout. It's safe to retry here: nothing more can be paid, because the summary call has no tools.
- Fallback model inside the same free key: when the summary call still fails, try `gemini-flash-lite-latest`. Both models returned tool calls on 26 Nov. Make it configurable as `HERALD_LLM_FALLBACK_MODEL`, and put only the name in env.
- Keep `maxDuration = 120` in mind. The whole run, including settlement, must finish under about 100 s, and the run's events must say which part ran long.
- If every model call for the summary fails, keep today's honest line, but word it as a result, not an error: "Paid 7 CCD and read '…' (tx …). The model was too busy to write its own summary, so this line comes from the tool results." Show it under the tx link, not as a red error.
- Accept: a mocked test where the loop model's last turn times out but the summary model answers, so the run ends `outcome: paid` with the model's summary. A mocked test where both fail gives the reworded line, with no error styling. A test that the summary call has no tools.

## r3(2). The hosted AI agent reuses its pass across runs
Two hosted `/api/demo/llm` runs seconds apart paid 7 CCD each (`7a380ae9…`, `e0ac066a…`), while the demo badged visitor already reuses its pass (r2f(3)).
- Apply the same server-side pass store to the agent-llm wallet in `/api/demo/llm` and the CLI. `pay_and_read` sends the stored `X-Herald-Pass` first, and pays only if the pass has expired, run out, or been refused.
- The tool result and the summary say "Pass reused, no new payment (bought in tx …)", with the link to the tx that bought the pass.
- Accept: a test with two agent runs inside 15 minutes that makes one payment, and the second run's summary names the reused pass's tx.

## r3(3). /go-live: what's done before judging, in date order
- The 8 Dec row lists anchors on chain and the tarball install, and both are already done. Sort every row by date. Mark done items **Done** with their date and evidence: attestations anchored on chain (txs `f8d0a624…`, `82ef3e97…`, `fe369e20…`), the mainnet registry read, the mainnet config behind an off flag, and `herald-door@0.1.0` on npm (https://www.npmjs.com/package/herald-door).
- Add a short "Before judging (by 9 Dec)" block. It holds only things that can actually happen by then: the browser-wallet proof recorded with a real wallet (Grok Bot), the test stablecoin request sent to Concordium (needs levithefirst's OK), and a first outside publisher in log-only mode (needs levithefirst). Label each one honestly as done, or as waiting with who it's waiting on.
- Keep the line "No users, no partners" until it stops being true.

## r3(4). A mainnet check that moves no money: badge lookup in log-only mode
Path to production median fell to 4: panels say every mainnet step is after judging. Add the one mainnet step that needs no money and no key:
- A `HERALD_CHECK_NETWORK=mainnet` option for the free part of the door only (steps 1–6: registry lookup, revocation, card hash). It runs through the hosted MCP (`network: mainnet`, read-only, HTTPS), stays in log-only mode, and never quotes or settles a payment.
- A script `pnpm check:mainnet-badge <badge>` that writes `docs/evidence/mainnet-check-<date>.md`. If there's no mainnet badge to check, it records the registry's state (contract_info, total agents if exposed) and says plainly that it found no badge. Never invent one.
- On `/go-live`, add a row marked **Done** only after Grok Bot runs the script and commits the evidence. Until then the row says "waiting on Grok Bot".
- Accept: a test that mainnet-check mode can't reach the payment code (no 402, no settle), and a test that the flag off means testnet.

## r3(5). A publisher page a real site owner can act on in five minutes
Blocker #1 in every round is "no outside publisher". Code can't recruit one, but it can make saying yes cheap. When levithefirst does outreach, he needs a single link:
- Add a `/publish` page in plain first-person copy. It covers what the owner gets: their own payTo, their own price, receipts under their name, and log-only mode first. It shows the copy-paste `herald-door` snippet for Next.js and for Express, the published npm package, and the `HERALD_PUBLISHERS` entry they'd send back. Generate that entry from a small form; it runs in the browser only, and nothing is sent.
- Link `/publish` from the nav and from `/go-live`'s "What a first outside publisher gets".
- Don't claim any partner. Don't add any mock publisher.
- Accept: a smoke check that `/publish` renders at 390 px, and that the generated entry passes the same schema check `HERALD_PUBLISHERS` uses.

Then update `docs/HANDOFF.md`. Add a section "After FIX_PROMPT_R3: commands Grok Bot runs, in order" with live checks for r3(1)–r3(5), including `pnpm check:mainnet-badge`. Then push.
