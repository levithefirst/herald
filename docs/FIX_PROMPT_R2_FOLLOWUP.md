# Herald: three small follow-ups from Grok Bot's round-2 live run

Same rules as `docs/FIX_PROMPT_R2.md`. Branch `ccr-fa6a4ebd-3qac2c`, one commit each (`r2f(1)` … `r2f(3)`), push after each. Evidence: `docs/evidence/e2e-2026-11-27-r2.md`.

## r2f(1). The agent's summary must never claim a payment that didn't happen (honesty bug)
A LIVE CLI run with Ollama `qwen2.5:3b` asked for a made-up slug (`payment-summary`) three times, got `404` on every `quote` and `pay_and_read`, paid nothing, then wrote: "I paid 7 CCD and read the article". The tx list was empty.
- After the run, check the summary against the tool results: if no `pay_and_read` returned `paid: true` (or a pass reuse with `status: 200`), replace the summary with a plain line built from the results ("I didn't pay: the article I asked for doesn't exist (404)." / "…the price was over my budget." etc.) and mark the run `outcome: "not_paid"`. Never show an explorer link that isn't in a tool result.
- Treat a `404` from `quote` or `pay_and_read` as a wrong pick for the "model got lost" rule (two in a row ends the run honestly, without paying).
- In the tool description and the `read_index` result, make the valid slugs explicit (`"slugs": [...]`), and reject unknown slugs in the tool itself with `{ error: "unknown slug, pick one of: …" }`.
- Accept: a test with a mocked model that requests a wrong slug and then claims payment; the final summary says no payment and no explorer link appears.

## r2f(2). One agent run per wallet at a time (nonce collision)
Two hosted `/api/demo/llm` runs overlapped (one request was cut off client-side but kept running on the server). Both signed from the agent-llm wallet with the same nonce, and one payment was refused at step 9 with `preflight_nonce_mismatch` before the model retried.
- Take a short per-wallet lock (Neon row or advisory lock, 90 s TTL) around quote → sign → settle in `/api/demo/llm`, `/api/demo/run` and the CLI. A second run waits up to 20 s, then answers JSON "Another run is using this agent's wallet right now. Try again in a minute." (409), without paying.
- Accept: a test that two concurrent runs never sign with the same nonce; the second gets 409 or waits.

## r2f(3). Demo badged visitor: reuse the pass across runs
Two back-to-back `/api/demo/run {"visitor":"badged"}` calls paid 7 CCD each (txs `8fb7900b…`, `1ea0b44d…`), because the pass lives only inside one run. HANDOFF expects the second run to be admitted on the pass with no new tx.
- Keep the demo badged visitor's `X-Herald-Pass` server-side (Neon, until it expires or runs out) and use it on the next run; the UI shows "pass reused, no new payment". The receipts still show one paid row per pass.
- Accept: a test with two runs inside 15 minutes → one payment.

Then update `docs/HANDOFF.md` and push.
