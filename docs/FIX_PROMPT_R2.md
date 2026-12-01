# Herald: round-2 fixes (one prompt, do all of it)

You are continuing **Herald** in `levithefirst/herald` (private), branch `ccr-fa6a4ebd-3qac2c`. Read `docs/FIX_PROMPT.md` (its rules still apply), `docs/HANDOFF.md`, `docs/DECISIONS.md` and `AGENTS.md` first. Three round-2 audits ran on Thu 26 Nov 2026 against `https://useherald.vercel.app` @16a3473: Sensei 32/40, Promptah's panel 0/6 for a top-3 slot (overall median 6), Tester 77/100. This prompt merges their must-fixes. Do them in order, one commit per fix (`r2(1): …` … `r2(12): …`), push after each, and never stop unless a **STOP** line says so. Anything that needs a key, a signed testnet transaction, a Vercel setting or a human goes into `docs/HANDOFF.md` as an exact command for Grok Bot.

Deadline: Wed 9 Dec 2026, 23:59 UTC (Thu 10 Dec, 12:59 AM WAT). Treat the demo video and the public repo as done.

## Non-negotiable rules

1. Every rule in `docs/FIX_PROMPT.md` (testnet only, no secrets in git, never print a secret, nothing public without levithefirst's OK, `levithefirst` on every name field, first-person plain copy with the MASTER_PROMPT rule 6 word list, no mocks in the judged path, scope discipline, gRPC-free box scripts, keep the evidence).
2. **Stable URL is `https://useherald.vercel.app`.** It serves this branch's preview. Never delete, rename or force-push `ccr-fa6a4ebd-3qac2c` (revoked token 1523's card still lives on its `herald-git-…` alias and the contract refuses updates on a revoked token).
3. **No Vercel AI Gateway, no credit card, anywhere.** No gateway provider, no `AI_GATEWAY_*` env, nothing that needs a card on file.
4. **The AI agent never claims LIVE unless a model call actually succeeded in that run.** Mistral's account has no API budget today (402 `billing_no_api_budget_configured`), so the hosted button will run SCRIPTED until a working key exists, and must say so once, plainly.
5. Nothing gets published to npm, nothing goes to mainnet, no third party is contacted. You prepare; levithefirst approves.

## Live facts (checked Thu 26 Nov 2026, about 9:15 PM WAT)

- **Root cause of both criticals:** `lib/articles.ts` reads `content/articles` with `readdirSync` at runtime, and `next.config.ts` `outputFileTracingIncludes` lists the articles only for `/api/crawl`, `/api/crawl/[slug]`, `/api/demo/run` and `/crawl`. `/api/demo/llm`, `/api/byo` (and `/api/mcp`, `/api/stats`, `/`, `/door`) don't get them, so on Vercel they throw `ENOENT … scandir '/var/task/content/articles'`.
- **Fail-open:** `lib/identity.ts:127-136`: when `reverify` returns `null` (chain unreachable) step 7 passes. Herald's rule is fail closed.
- **Mixed labels:** `app/door/AgentPanel.tsx` prints `LIVE: <model> is choosing the tools.` before the first model call, then the run falls back and prints `SCRIPTED:` lines.
- **Browser-wallet proof format works headless.** Grok Bot generated a legacy web3-id `VerifiablePresentation` (the format `@concordium/browser-wallet-api-helpers` `requestVerifiablePresentation` returns; latest `3.3.0`) for the Badged visitor's account with `Web3StatementBuilder().addForIdentityCredentials([0], b => b.addRange('dob','18000101',<today-18y>))`, filled with `createAccountDID('Testnet', credId)`, via `getVerifiablePresentation`: 2.8 KB, birthday not revealed. Server-side verification is `verifyPresentation(vp, globalContext, publicData)` with `web3-id` `getPublicData(grpc, 'Testnet', vp)` (gRPC, Vercel only). A public fixture is at `test/fixtures/legacy-vp-visitor-badged.json` (Grok Bot adds it; it reveals nothing private).
- **No-card LLM, verified:** Grok Bot runs Ollama on the box with `qwen2.5:3b` (Qwen2.5-3B-Instruct Q4_K_M). Its OpenAI-compatible endpoint `http://127.0.0.1:11434/v1/chat/completions` returned a correct `tool_calls` response (`read_index`, args `{}`) in about 4 s on CPU. It is reachable from the box only, not from Vercel, so it powers CLI LIVE runs and the video, not the hosted button. Expect plain JSON tool args and occasional wrong picks from a 3B model; design for it (r2(5)). Hosted free tiers (Groq, Google AI Studio Gemini, OpenRouter `:free`) and Mistral's free plan need levithefirst to create an account or key, so code must accept them by env alone.
- **Default live LLM: Google Gemini, free tier, no card, verified.** levithefirst's Google AI Studio key works. Env on Vercel (Preview, branch `ccr-fa6a4ebd-3qac2c`, all Sensitive): `HERALD_LLM_PROVIDER=google`, `HERALD_LLM_API_KEY`, `HERALD_LLM_MODEL=gemini-3.1-flash-lite`, `HERALD_LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `HERALD_LLM_LABEL="Gemini 3.1 Flash-Lite (Google AI Studio free tier)"`, `HERALD_LLM_ORDER=google,mistral`. On the OpenAI-compatible endpoint a single tool call works, but the **second turn fails with 400 "Function call is missing a thought_signature"** unless the assistant message echoes `extra_content.google.thought_signature` back. So add provider `google` using **`@ai-sdk/google`** (`createGoogleGenerativeAI({ apiKey: HERALD_LLM_API_KEY })`, native API, handles thought signatures); keep `openai-compatible` for Ollama/Groq/OpenRouter and use `HERALD_LLM_BASE_URL` only there. `gemini-2.5-flash` is closed to new users (404) and `gemini-3.5-flash` / `gemini-3.8-flash` / `gemini-flash-latest` answered 503 "high demand" today; `gemini-3.1-flash-lite` and `gemini-flash-lite-latest` returned tool calls. Treat 429/503 as "live model unavailable" and retry once after 2 s before falling back to SCRIPTED (before any payment). Free-tier limits are low, so keep the hosted button's per-IP cap at 5/h.
- **PLT price token:** the official route for a test stablecoin is Concordium's PLT issuance form (testnet). Its metadata file is `public/plt/htusd.json` (Herald Test Dollar, `HTUSD`, 6 decimals). If issued, the r2(9) door uses `HERALD_PRICE_ASSET=HTUSD`; until then it stays quote-only.
- **npm names:** `herald-door` and `@levithefirst/herald-door` are both unclaimed (404). `@herald` is not our scope.
- Paid admission to pin as the badged fallback: `18367571feabc348cf3b0bbfa4f7e456be5402fe03de3fc26644820419eddb01` (7 CCD to publisher-payto, pass reuse after). AI-agent payment: `b8aa2a62fc6ca410cf49f2b9bb830be3fa2ea5743e435f15f6399fe37dbcd259` (SCRIPTED).

## Merged must-fix list, in order

### r2(1). AI agent must not crash, and must carry one honest label (Tester N-1, critical)
- Replace runtime `readdirSync` with a build-time module: `scripts/gen-articles.ts` (run in `prebuild` and `pretest`) turns `content/articles/*.md` into `lib/articles.generated.ts`; `lib/articles.ts` imports it. No route reads the filesystem for articles. Keep `outputFileTracingIncludes` only where it's still needed for other files.
- Every tool in `lib/llmagent.ts` catches its own errors and returns `{ error: "<plain reason>" }` to the model or script; the route never returns 500 and never shows a filesystem path, stack or env name. `POST /api/demo/llm` returns JSON or a stream that ends with a clear `{type:"error", message}` event.
- Mode label is decided **after** the first model call: the panel shows "Starting the agent…" until either the first model response arrives (`LIVE: <provider>/<model>`) or the call fails (`SCRIPTED: live model unavailable (<reason in plain words>)`). Only one of the two labels ever shows in a run. If a live run fails after paying, it stays LIVE and shows the error; it never switches label mid-run. The receipt `source` matches (`demo:llm-live` / `demo:llm-scripted`).
- The "Replay last run" checkbox applies to the agent card too (replays the last agent run, labelled REPLAY plus its original mode), or is hidden for it.
- Accept: unit tests for each tool error path, the label state machine (live success, live 402, live failure after pay, no key), and a test that no response body contains `/var/task`, `ENOENT` or a stack; `pnpm build && pnpm start` then `curl -X POST localhost:3000/api/demo/llm` without a wallet returns clear JSON, not 500.

### r2(2). Bring your own badge works for every valid badge (Tester N-2, critical)
- `/api/byo` fixed by r2(1); also wrap it in try/catch returning JSON `{error, message}` with 502/503 and a plain reason, never an empty 500.
- Apply the same guard to every `/api` route (a shared `withJsonErrors` wrapper), including `/api/mcp` and `/api/stats`.
- Accept: `pnpm test:smoke` gains checks for `/api/byo?badge=JyP9YVUwEXJHHMVD1FZNJ` (200, steps 1-7 plus the real 402 terms), the CAIP-19 form, and `/api/demo/llm` without wallet (JSON). Add `pnpm test:smoke:live` that runs the same read-only checks against `$BASE` (no payments), and list it in HANDOFF.

### r2(3). Fail closed on ZK re-verification (Sensei)
- In `lib/identity.ts`, `reverified === null` on any **paid** path (door knock before 402, settle, pass reuse) refuses with "I couldn't re-check the owner's Concordium ID proof against the chain right now, so I'm not letting anyone pay. Try again in a minute." Free `/api/check` may show `reverified: null` as a warning, never as pass. Cache a successful re-verify for 10 minutes only.
- Accept: tests for null on knock, settle and pass reuse (all refuse, no settle called), and for free check (warn).

### r2(4). Kill the presentation debt: README, replays, copy (Sensei, Tester N-3, Promptah)
- README: every link uses `https://useherald.vercel.app` (Demo, free check, agent card, MCP); the stranger line says "gets the free tier"; order is video first, then `/`, then `/door`. Grep the repo (README, docs/ENCODE-COPY.md, DEMO-SCRIPT, X-POST, GO-LIVE, app, components, lib) for `herald-git-` and `git-ccr`; only HANDOFF/evidence/REGISTER history and the revoked card may keep them.
- Replays: `/api/demo/last` only returns receipts whose `schema_version` matches the current 11-step door (add the column; old rows get `1`). Badged fallback pins `18367571…` instead of the old 1 CCD tx. If a visitor has no current-schema run, the tile says "No run on the current door yet" (no stale rows).
- `/door` intro: "Only the Badged crawler pays. The others show where Herald stops them." One accurate mode line on the agent card (r2(1)).
- Step 7 on `/door` and `/api/check` links in one click to `/api/id/attestation/<badge>` and says "Proved once with Concordium ID, valid 30 days, re-checked against the chain on every paid visit."
- Receipts show the spread: "Paid 7 CCD · fee Herald sponsored 5.14 CCD · net to publisher 7 CCD, net cost to Herald 5.14 CCD" (read the fee from the settle result, not a constant).
- Accept: a test that fails if `herald-git-`/`git-ccr` appears outside the allowed files; smoke checks that `/` tiles never show a pre-fix row.

### r2(5). A real LLM agent with no card (Sensei, Promptah blocker 3)
- Make the model pluggable by env, no gateway: `HERALD_LLM_PROVIDER=mistral|openai-compatible`, with `HERALD_LLM_BASE_URL`, `HERALD_LLM_API_KEY` (optional for local), `HERALD_LLM_MODEL`, `HERALD_LLM_LABEL` (shown on screen, e.g. "Groq · llama-3.3-70b" or "Ollama on my machine · qwen2.5:3b"). Use `@ai-sdk/openai-compatible`. Keep Mistral via `@ai-sdk/mistral` as one option. Try providers in the order given in `HERALD_LLM_ORDER` and fall back to SCRIPTED only when all fail before paying.
- Small models: keep the tool schemas tiny, give the model a two-line system prompt, cap at 6 steps, and validate tool args with zod; if the model loops or picks a wrong tool twice, end the run honestly ("the model got lost") without paying.
- CLI `pnpm agent:llm -- --base $BASE` uses the same env, so Grok Bot can run it against a local Ollama model and get a genuine LIVE run for evidence and the video. Also document driving `agents/mcp-door.ts` from any MCP client (Claude Desktop, Cursor) as a second live path.
- Accept: tests with a mocked OpenAI-compatible server (tool call → pay → summary) and with a 402/401 provider (falls back to SCRIPTED before paying); `pnpm agent:llm` prints the provider label it actually used.

### r2(6). Owner "prove it" page with the Concordium Browser Wallet (Sensei)
- `/prove/[badge]`: explains in two lines what is proved (18+, birthday not shown, valid 30 days), gets a challenge from `/api/id/challenge`, calls `detectConcordiumProvider()` then `requestVerifiablePresentation(challenge, statements)` from `@concordium/browser-wallet-api-helpers` (pin `3.3.0`) with the dob range statement for account credentials, and posts the result to `/api/id/attest`.
- `/api/id/attest` accepts both formats: the existing V1 presentation (CLI) and the legacy web3-id presentation (wallet). For legacy, verify with `verifyPresentation` + `getPublicData`, check the challenge is Herald's unused nonce (bind the badge by deriving the challenge as `sha256(nonce || "badge:" || badge)`), check the credential DID's credId is on the badge owner's account, and store the same attestation row with `format: "web3id-v0" | "vp-v1"`.
- No wallet installed: show the install link and the CLI fallback; never block the page.
- Accept: unit test verifying `test/fixtures/legacy-vp-visitor-badged.json` parsing and every binding failure (wrong challenge, wrong owner, expired nonce); Playwright test that `/prove/<badge>` renders and handles "no wallet".

### r2(7). Anchor each attestation on chain (Promptah close-4th, Sensei 9)
- After a successful attest, submit one `RegisterData` transaction from the facilitator sponsor account with `sha256(presentation JSON)` plus the badge (≤ 256 bytes, CBOR or `herald:attest:v1:<badge>:<hash>`), store `anchor_tx`, and show it on step 7 with a CCDExplorer link. If the anchor fails, keep the attestation and show "anchor pending", retrying on the next re-verify; never fail the door on a missing anchor.
- `scripts/anchor-attestations.ts` (`pnpm anchor:attestations`) backfills the three existing attestations (wallet-proxy mode, run by Grok Bot).
- Accept: tests for anchor payload size and the pending path; HANDOFF command for the backfill.

### r2(8). Make the Dispatch honest and get the door ready for an outside publisher (all three)
- Relabel the Dispatch everywhere: "My own dev log, run as a publisher so you can try the door. It's not a customer." Add three non-Herald posts (plain, first person, about building on a phone with Claude Code, testnet faucets, and what pay-per-crawl means for small sites) so a judge isn't only paying to read about Herald.
- Multi-publisher config: `HERALD_PUBLISHERS` (JSON array: `id, name, origin, payTo, price, mode, freeTier`), one `/api/p/[publisher]/[...path]` reverse-proxy door per entry that forwards admitted requests to the publisher's `origin` and returns its body, with receipts under the publisher's name and payTo. The Dispatch becomes one entry. Onboarding an outside publisher is then one env entry, no code.
- `packages/door/examples/express-outside.ts`: the 15-line snippet an outside owner pastes into their own server, in log-only mode first.
- **STOP:** don't add any third-party publisher entry or contact anyone. HANDOFF lists what levithefirst must approve.
- Accept: tests for the proxy (admitted forwards, refused never hits origin, payTo per publisher, log-only never blocks).

### r2(9). Path to production a judge can believe (Promptah blocker 2)
- `/go-live` page (and `docs/GO-LIVE.md` in sync): dated milestones from today to 31 Jan 2027 written as plans, not claims (mainnet sponsor funding amount, mainnet addresses read from `contract_info`, ops checklist, first-partner slot "open"), the price model, the abuse model, and the grants path. No invented users.
- A labelled EURR door: `/api/p/dispatch-eurr/…` returns a real x402 402 priced in EURR (PLT path already built) with a banner "Quote only: Concordium hasn't issued testnet EURR to Herald yet". It never settles until `HERALD_EURR_ENABLED=true`.
- Accept: tests for the EURR 402 shape and that it refuses to settle while disabled.

### r2(10). Make the package installable without publishing (Sensei)
- Rename `packages/door` to package name `herald-door` (keep the import alias), build to `dist/` with types, `files`, `exports`, a README, and `"private": false` but **no publish step**. CI runs `pnpm --filter herald-door pack` and installs the tarball into `packages/door/examples` to prove it works. Copy says "the herald-door package (in the repo; not on npm yet)" until it's published.
- Accept: CI step green; README install line `npm i ./herald-door-<v>.tgz` works from the packed file.

### r2(11). Badge-less counter (Tester N-4)
- `/api/door/headline` and `/api/crawl` badge-less refusals must bump `herald_counters`; make `bumpCounter` failures log a one-line warning (no secrets) instead of being swallowed. `/api/stats` reads the same scope.
- Accept: test that two badge-less knocks raise `refusedWithoutBadge` by two.

### r2(12). Finish
1. Clean clone: `pnpm install && pnpm typecheck && pnpm lint && pnpm test && pnpm lint:copy && pnpm check:secrets && pnpm build && pnpm test:smoke` green. Full-history secret scan green.
2. Append round-2 before/after to `docs/JUDGING.md` (scores above, what each fix addressed).
3. Push to `ccr-fa6a4ebd-3qac2c` (preview only).
4. Update `docs/HANDOFF.md`: replace the "After FIX_PROMPT" command section with **"After FIX_PROMPT_R2: commands Grok Bot runs, in order"**, filled in with expected output, covering at least: new env names (Preview scope) and a branch redeploy; `pnpm test:smoke:live` against `https://useherald.vercel.app`; `pnpm anchor:attestations`; a fresh live run of all five visitors on the stable domain so replays are current (badged pays 7 CCD once, then pass reuse); `pnpm agent:llm` with `HERALD_LLM_PROVIDER=openai-compatible HERALD_LLM_BASE_URL=http://127.0.0.1:11434/v1 HERALD_LLM_MODEL=qwen2.5:3b HERALD_LLM_LABEL="Ollama on my machine · qwen2.5:3b"` for a LIVE CLI run saved to `docs/evidence/agent-live-<date>.md`; a `/prove/<badge>` check; and the approvals list below.

## Approvals that stay with levithefirst (list them in HANDOFF, do none of them)
- Any outside publisher or API behind the door, and any message asking someone to join.
- Publishing `herald-door` to npm.
- Submitting the PLT issuance form and the Discord ask (drafts in HANDOFF; levithefirst approved asking, he submits).
- Mainnet, production deploy, repo public, video upload, Encode submission, X post.
