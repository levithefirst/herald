# Herald handoff

Kept current after every milestone. Public data only. Never paste a key, export file, or token here.

## Done

- Judge fixes (28 Nov 2026, Claude): one-click "Run live test" on `/door` (live tx [f37c09e9…](https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9), 8.4 s), CCDExplorer links next to every tx, account, badge and contract, a copy-paste curl for the raw 402 on `/`, `/door` and the README, the CIS-8 linked badge preselected on `/door`, a red BADGE REVOKED banner, the x402 spec callout, and identity copy reframed to "a real, accountable person stands behind this agent". DECISIONS #70 to #76. The live test pays 7 testnet CCD from the Badged crawler's wallet per press: keep that wallet funded (`/api/demo/status` shows its balance).

- FIX_PROMPT_R3 (27 Nov 2026, Claude), 14 fixes: the agent's summary is its own tool-less call, the agent reuses its pass and buttons say what they cost, herald-door on npm in the copy, first paint matches the live state, the Anonymous and pass-reuse replays, `/go-live` in date order, `/publish`, the CIS-8 example button, the `/prove` click test, a lighter `/receipts`, a mainnet log-only badge check, refusals that say their cause, the EURR quote without a badge, and the free-tier cap keyed on Vercel's header with a visible counter backend. DECISIONS #56 to #69.

- FIX_PROMPT_R2_FOLLOWUP (27 Nov 2026, Claude): `r2f(1)` the agent's money line comes from tool results (no false "I paid"), unknown slugs refused in the tools; `r2f(4)` real sponsored fee on receipts (`CcdAmount` read as CCD was the bug) plus `pnpm receipts:backfill-fees`; `r2f(2)` one run per agent wallet (lock, 409) and aborts never pay; `r2f(3)` the demo badged visitor reuses its pass across runs; `r2f(5)` mainnet registry addresses read (match) and a mainnet profile behind a flag that stays off; `r2f(6)` the Anonymous scraper tile shows the badge-less counter, and nonce-overlap refusals say so. DECISIONS #50 to #55.

- FIX_PROMPT_R2, all twelve fixes (27 Nov 2026, Claude): `r2(1)` no runtime article reads, JSON errors on every route; `r2(2)` one honest LIVE/SCRIPTED label; `r2(3)` step 7 fails closed; `r2(4)` replays on the current schema, stable links; `r2(5)` env-driven models with no card (Gemini, Ollama, Mistral); `r2(6)` `/prove/<badge>` with the Browser Wallet; `r2(7)` RegisterData anchors; `r2(8)` honest Dispatch, `HERALD_PUBLISHERS` reverse-proxy door; `r2(9)` `/go-live` and the EURR quote door; `r2(10)` herald-door tarball; `r2(11)` badge-less counter; `r2(12)` finish, plus `repin:all` recording the revoked-token rejection. Details in `docs/TEST.md` and `docs/DECISIONS.md` #37 to #49.

- FIX_PROMPT, all eight fixes (26 Nov 2026, Claude): `fix(1)` Concordium ID 18+ proof at the person step, `fix(2)` `@herald/door` and The Herald Dispatch, `fix(3)` free tier and log-only, `fix(4)` hosted MCP, local MCP door, Mistral agent with labelled scripted fallback, CIS-8 Linked-key step, `fix(5)` 7 CCD pass, fee-floor guard, EURR/USDR switch, `fix(6)` cards on `https://useherald.vercel.app` and `repin:all`, `fix(7)` flood control, `fix(8)` front door, bring-your-own badge, Tester bugs. 139 unit tests, 12 smoke checks, clean clone and full-history secret scan green. Details per fix in `docs/TEST.md` and `docs/DECISIONS.md` #17 to #36.

- M0: Next.js 16 + Tailwind 4 skeleton, brand tokens, fonts, brand files vectorized from the supplied logo, `.gitignore`, `.env.example`, `check:secrets`, CI, testnet-only config, MIT licence.
- M1: registry client with zod schemas and 429 retry, tools/list drift check, badge pipeline (steps 1 to 6), `/api/check/{badge}` live against testnet, `/api/health`.
- M4: `/` (vellum), `/door` (hall, streamed checks, REPLAY toggle, balances), `/receipts`, `/agents`, demo runner `POST /api/demo/run` with per-IP and daily limits, `/api/demo/status`, `/api/demo/last`.
- M3: in-process x402 facilitator (sponsor = Herald's testnet account), door `/api/door/headline` with all 10 steps, payer binding, receipts (Neon or labelled in-memory), visitor CLI `agents/visitor.ts`, `pnpm e2e:testnet`, `/api/admin/selftest` for gRPC checks inside the deployment.
- M6: three judging rounds in `docs/JUDGING.md`; every must-fix fixed (paid door fails closed without the person check, build-time registry check, cost/latency table, honest copy).
- M7: clean clone green (install, build, 68 tests), full-history secret scan green, brand check green.
- M5: README, GO-LIVE, DEMO-SCRIPT, ENCODE-COPY, X-POST, banned-words lint.
- M2: card composition (ERC-8004 + A2A), versioned `public/cards/`, verbatim card route, signing scripts (`build-card`, `register-agent`, `pin-card`, `set-agent-wallet`, `revoke-agent`, `sign-and-send`) with dry-run and out-payload modes, `docs/REGISTER.md`.

## Env vars

| Name | Where it lives | Secret |
|---|---|---|
| `CONCORDIUM_NETWORK` (=testnet) | Vercel, box | no |
| `CONCORDIUM_GRPC_HOST`, `CONCORDIUM_GRPC_PORT` | Vercel, box (defaults fine) | no |
| `REGISTRY_MCP_URL`, `REGISTRY_REST_URL` | defaults fine | no |
| `TRUSTED_REGISTRIES` (=12802,0) | Vercel | no |
| `HERALD_PUBLIC_URL` | Vercel | no |
| `HERALD_BADGE` | Vercel | no |
| `HERALD_PAYTO_ADDRESS` | Vercel | no |
| `HERALD_PRICE_MICROCCD` (=1000000) | Vercel | no |
| `FACILITATOR_SPONSOR_ADDRESS` | Vercel | no |
| `FACILITATOR_SPONSOR_WALLET_EXPORT_B64` | Vercel (Sensitive) | **yes** |
| `VISITOR_BADGED_BADGE`, `VISITOR_REVOKED_BADGE` | Vercel | no |
| `VISITOR_BADGED_WALLET_EXPORT_B64` | Vercel (Sensitive), box | **yes** |
| `VISITOR_REVOKED_WALLET_EXPORT_B64` | Vercel (Sensitive), box | **yes** |
| `VISITOR_STRANGER_WALLET_EXPORT_B64` | Vercel (Sensitive), box | **yes** |
| `HERALD_OWNER_WALLET_EXPORT` | box only (scripts) | **yes** |
| `HERALD_ADMIN_TOKEN` | Vercel (Sensitive) | **yes** |
| `DATABASE_URL` | Vercel (Neon integration) | **yes** |
| `NEXT_PUBLIC_EXPLORER_BASE` | defaults fine | no |

Wallet exports: every `*_WALLET_EXPORT` accepts a file path; every `*_WALLET_EXPORT_B64` accepts the base64 of the export file (`base64 -w0 wallet.export`). Use `_B64` on Vercel, paths on the box. The `_B64` value wins when both are set.

## Accounts (public addresses only)

| Role | Address |
|---|---|
| Herald owner | `34ULL1g7DW7fEneaGv9D3Rvyv3G8CKeaG5GQ3A8zKtTuwSeTou` |
| Herald payTo | `4J69tUGMme75NL1HnhPKAu38yZRhMvviMa7crwSSYw3rB9fEDc` |
| Facilitator sponsor | `3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X` |
| Badged visitor | `4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn` |
| Revoked visitor | `4qcUdUGXFWzzWAjtQ4JPxcFptp5XUhcx24XJSkbAd6aPFsQ2s1` |
| Stranger | `4U3Sein9yRniCdFMrAW3SVYeGw4CVT2PMwUM4Pu1FwdmahBYhm` |
| LLM agent (Fix 4, cred index 6) | `4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ` |
| Publisher payTo (Fix 2, cred index 7) | `4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6` |
| LLM agent Ethereum key (Fix 4, throwaway) | `0x45108612cde210a3f6af973a2b9bc0200ea003fb` |

## Badges and card URLs

| Agent | token_id | Badge | Card URL |
|---|---|---|---|
| Herald | 1525 | `JyP9YWaRAYoD7Uj4rKAsi` | https://herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app/cards/herald-v2.json |
| Badged visitor | 1524 | `JyP9YVUwEXJHHMVD1FZNJ` | https://herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app/cards/visitor-badged-v2.json |
| Revoked visitor | 1523 | `JyP9YUPTJVoMTEFUo5pVZ` (Revoked) | https://herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app/cards/visitor-revoked-v2.json |

## Tx hashes (CCDExplorer)

| What | Tx |
|---|---|
| Herald register | [d6bad80d23…](https://ccdexplorer.io/testnet/transaction/d6bad80d235cc4f15c9cf7e0d4d6204d5419a60eba12c16cd77320dc9dde2285) |
| Herald pin v2 | [e0014181cb…](https://ccdexplorer.io/testnet/transaction/e0014181cbafcd697fcc433f49f02852aa30bd315eb9956f7e9f0afd502da92f) |
| Badged register / pin | [0eb2f57e24…](https://ccdexplorer.io/testnet/transaction/0eb2f57e24ec046bbddcadda74558906c3fb3536285e1d8061033fab46a667f6) / [457fb3b014…](https://ccdexplorer.io/testnet/transaction/457fb3b014527d034e31f4cde4fbe610b72f45abf9222a913329f34024f633b1) |
| Revoked register / pin / revoke | [adcbcac864…](https://ccdexplorer.io/testnet/transaction/adcbcac86477afd3f90c3a97b63ef6fe09627d9df1dcd601368e7a6889344864) / [6bd7f88548…](https://ccdexplorer.io/testnet/transaction/6bd7f88548010d1f7fe1e498afd6863356eec7fb276f85b96597582f6271b304) / [05f40c7a09…](https://ccdexplorer.io/testnet/transaction/05f40c7a09ae4e16ac6ce1953eaabccad23848f4c3f0f12b572859660a64134e) |
| First paid admission | [bf32ec8e33…](https://ccdexplorer.io/testnet/transaction/bf32ec8e33fbf66b210673a57ac92266e31f75a92754bce77adac93a6713a989) |

## Grok Bot run, Thu 26 Nov 2026

Accounts were created headlessly (test Identity Provider form + credential deployment) and funded from the faucet. This box can't reach gRPC on port 20000, so scripts ran with `CONCORDIUM_SUBMIT_VIA=wallet-proxy` (testnet wallet-proxy REST for nonce, submit and status; signing unchanged). Steps 1 to 6 below are done; evidence in `docs/evidence/e2e-2026-11-26.md`.

## Grok Bot prep for FIX_PROMPT, Thu 26 Nov 2026, 4:30 PM WAT

- Headless Concordium ID proof works: a VerifiablePresentationV1 account proof "dob ≤ today − 18y" was generated on the box for the Badged visitor's account (recipe in the private FIX_PROMPT, now outside the repo). Verification needs gRPC, so it runs on Vercel.
- Two new accounts and a throwaway Ethereum key created and funded (table above). Keys stay in `/workspace/herald-secrets`.
- 20 badge-less refusals from Tester's flood removed from `herald_receipts` (backup of the public rows kept on the box). Paid admissions and one row per demo visitor kept.
- Stable URL: `https://useherald.vercel.app`, a project domain assigned to branch `ccr-fa6a4ebd-3qac2c` (serves the branch preview, no production deploy). Cards are not re-pinned yet; that happens after the FIX_PROMPT work (FIX_PROMPT HANDOFF step 8).
- LLM agent: direct Mistral (`@ai-sdk/mistral`, `MISTRAL_API_KEY`), no Vercel AI Gateway. Without a key the "Real AI agent" button runs a fallback labelled SCRIPTED.

## Waiting on Grok Bot (commands in order, expected output)

1. Create six throwaway testnet accounts in the Concordium wallet with the test Identity Provider (Herald owner, Herald payTo, facilitator sponsor, Badged, Revoked, Stranger). Fund them from the faucet (sponsor 50+ CCD, Badged 20+, the rest 5+). Export each. Put the `_B64` values in Vercel as Sensitive env vars, keep the files on the box. Expected: no key printed anywhere.
2. Set the public Vercel env vars: `HERALD_PUBLIC_URL`, `HERALD_PAYTO_ADDRESS`, `FACILITATOR_SPONSOR_ADDRESS`, `HERALD_ADMIN_TOKEN` (Sensitive), and add Neon from the Vercel Marketplace (`DATABASE_URL`).
3. Once levithefirst has approved a public preview (see below): run `docs/REGISTER.md` sections 1 to 3 on the box with `BASE=<preview URL>`. Expected: each `register-agent` prints `FINALIZED tx …`, a `token_id` and a badge; each `pin-card` ends `check_badge …: badge_valid=true, issues=0`; `revoke-agent` prints `FINALIZED`. Commit the new files in `public/cards/`.
4. Set `HERALD_BADGE`, `VISITOR_BADGED_BADGE`, `VISITOR_REVOKED_BADGE` in Vercel and redeploy.
5. `curl -H "authorization: Bearer $HERALD_ADMIN_TOKEN" $BASE/api/admin/selftest`. Expected: `ok: true`, a block height, the IdP list, balances.
6. `CONCORDIUM_NETWORK=testnet pnpm e2e:testnet $BASE/api/door/headline`. Expected: 4 rows all `as expected`, a tx hash on the `badged` row. Commit `docs/evidence/e2e-<date>.md`.
7. Press all four buttons on `$BASE/door` from a phone. Expected: REFUSED, REFUSED, REFUSED (step 8), ADMITTED with CCDExplorer link.
8. Lighthouse (mobile) on `$BASE/` and `$BASE/door`; paste the scores into `docs/TEST.md`. Local runs: accessibility, best practices and SEO 100; performance 83 to 94 (sandbox CPU noise).
9. Record the demo (1920×1080) from `docs/DEMO-SCRIPT.md`, and a 20-second GIF of the door to replace `docs/assets/door.gif`.
10. Run your own judging rounds into the empty "Grok Bot rounds" section of `docs/JUDGING.md`.
11. Fill the Accounts, Badges and Tx tables above.

## Keep the card URLs alive

The pinned cards live at the branch preview alias `herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app`. The on-chain `agent_uri` of all three agents points there. Don't delete or rename the branch `ccr-fa6a4ebd-3qac2c` before judging ends, or every badge's step 4 ("Card untouched") fails. A move to a stable domain is a new `build-card` + `pin-card` per agent.

## Waiting on levithefirst

1. Approve one public exception: the Vercel preview that hosts `/.well-known/agent-card.json` and `/cards/*` needs Deployment Protection off (or a public alias) so the registry can fetch and hash the cards. Nothing else goes public.
2. Review the copy in `docs/ENCODE-COPY.md` (first person, a draft; the X post draft is now outside the repo).
3. The demo video link: in `README.md`, replace the text between `<!-- VIDEO_URL -->` and `<!-- /VIDEO_URL -->` with the link (one line, nothing else changes).
4. `packages/door/package.json` now has `repository`, `homepage` and `bugs`. They ship only with the next npm version you approve; 0.1.0 on npm stays as it is.

## Placeholder assets still to replace

| File | Status |
|---|---|
| `public/brand/*` (10 files) | final, all derived from your `herald-logo.png`. `pnpm brand:check` green. Swap any file by dropping a new one with the same name. |
| `docs/assets/door.gif` | still frame from the live door; replace with a 20-second recording |
| Demo video | not recorded yet |

## Submission checklist (Encode fields)

| Encode field | Source | Status |
|---|---|---|
| Project Name | `docs/ENCODE-COPY.md` | ready: Herald |
| Project Description (≤ 280) | `docs/ENCODE-COPY.md` | ready, 219 characters |
| Project Image | `public/brand/og-image.png` (1200×630) | ready |
| Team Members | levithefirst | ready |
| Challenges & Tracks | `docs/ENCODE-COPY.md` | ready |
| Demo video link | recording + upload | waiting on Grok Bot, then levithefirst |
| Presentation link | optional | not made |
| Live demo link | public preview URL | waiting on levithefirst's OK |
| Public repo | `levithefirst/herald` made public | waiting on levithefirst |
| CCDExplorer link | first paid admission tx | waiting on step 6 above |
| Go-live plan | `docs/GO-LIVE.md` | ready |

## Things that need levithefirst's explicit OK

- Making the repo public
- A production domain / production deploy (and the one public preview for the cards)
- Uploading the demo video
- Submitting on Encode
- Posting on X

## Not built (stretch, cut on purpose)

Herald as an MCP tool, CIS-8 linked Ethereum key, ZK "18+" gate. The core loop (four visitors, payer binding, sponsored payment, explorer links, card-hash check) comes first and is done in code.


## Round 2 (Thu 26 Nov 2026, 9:20 PM WAT)

Audits: Sensei 32/40, Promptah panel 0/6 for top 3, Tester 77/100. Claude Code prompt: the private FIX_PROMPT_R2 (outside the repo). Grok Bot prep: a legacy web3-id presentation (browser-wallet format) generated headless, saved as the public fixture `test/fixtures/legacy-vp-visitor-badged.json` (fixed test challenge, birthday not revealed); a local Ollama model (`qwen2.5:3b`, OpenAI-compatible API on 127.0.0.1:11434, box only) for a LIVE CLI agent run with no card; tool calling checked. Start it with `OLLAMA_HOST=127.0.0.1:11434 nohup ~/.local/ollama/bin/ollama serve > ~/.local/ollama/serve.log 2>&1 &` if it isn't running (the Ollama registry download is blocked on this box; the model was built from the Hugging Face GGUF in `~/.local/ollama/models`).

## Live LLM and test stablecoin (Thu 26 Nov 2026, 9:15 PM WAT)

- Gemini free-tier key verified (tool calling works on `gemini-3.1-flash-lite`; second turn needs the native `@ai-sdk/google` provider for thought signatures). Vercel Preview env for branch `ccr-fa6a4ebd-3qac2c`, Sensitive: `HERALD_LLM_PROVIDER=google`, `HERALD_LLM_API_KEY`, `HERALD_LLM_MODEL=gemini-3.1-flash-lite`, `HERALD_LLM_BASE_URL`, `HERALD_LLM_LABEL`, `HERALD_LLM_ORDER=google,mistral`. Key file on the box: `/workspace/herald-secrets/llm.key`.
- Test stablecoin request (levithefirst approved asking; he submits): Concordium PLT issuance form https://docs.google.com/forms/d/e/1FAIpQLScjTvpdAYeWO9VEYitaXR46Fb5flT70zi5U88dVsjLIKWAKXA/viewform (linked from https://docs.concordium.com/en/mainnet/tutorials/plt/request-plt.html). Metadata: https://useherald.vercel.app/plt/htusd.json. For existing EURR/USDR test balances there is no faucet; ask in the Concordium Discord (https://discord.com/invite/GpKGE2hCFx).

## Grok Bot run after FIX_PROMPT, Thu 26 Nov 2026 (done)

Evidence: `docs/evidence/grokbot-run-2026-11-26-after-fixes.md`, `docs/evidence/e2e-2026-11-26-crawl.md`, `docs/evidence/agent-2026-11-26.md`.

| What | Value |
|---|---|
| agent-llm token / badge | 1530 / `JyP9Yc3ppgHrG6uzTNRAd`, card https://useherald.vercel.app/cards/agent-llm-v2.json |
| agent-llm register / pin | [ae291b5d…](https://ccdexplorer.io/testnet/transaction/ae291b5d807b1db3b7796f7b01db8420e8d66964616da137671b303d8855342a) / [e202322b…](https://ccdexplorer.io/testnet/transaction/e202322b197dab372226b8e117873ab50da75e5d7c1e06d307304d152c86c5df) |
| CIS-8 link 0x4510…03fB | [7eb9b662…](https://ccdexplorer.io/testnet/transaction/7eb9b6620e6e60d5e71ece5bb6982960a4c5cc198499baea4e62b47c2ad49a4f) |
| setExternalReference token 1530 | [e25c1c9f…](https://ccdexplorer.io/testnet/transaction/e25c1c9f7dc693a06bddb07b97cea924a852f08d0134410a3ff2efe9381ac0be) |
| ID attestations (reverified) | Badged, Herald, agent-llm |
| Paid e2e on /api/crawl (7 CCD to publisher) | [18367571…](https://ccdexplorer.io/testnet/transaction/18367571feabc348cf3b0bbfa4f7e456be5402fe03de3fc26644820419eddb01), then pass reuse with no tx |
| AI agent (SCRIPTED, Mistral 402 billing) | [b8aa2a62…](https://ccdexplorer.io/testnet/transaction/b8aa2a62fc6ca410cf49f2b9bb830be3fa2ea5743e435f15f6399fe37dbcd259) |
| Re-pin herald → v3 | [23e7904f…](https://ccdexplorer.io/testnet/transaction/23e7904f2f97f283ad29faee6b026bf37f542603e23637b052d4808bf01c03b9) |
| Re-pin visitor-badged → v3 | [84064897…](https://ccdexplorer.io/testnet/transaction/8406489744e8bc1cc301d34ea5aad6238c88b212aa78f047e62eb8f39dfb66a4) |
| Re-pin visitor-revoked | rejected by the contract (-7202, revoked token), [aa3f0950…](https://ccdexplorer.io/testnet/transaction/aa3f09501ea20383f6cbdb0b59e215b96660db7def579955498b0120aecd4010); its card stays on the branch alias, so keep the branch |

Vercel Preview env now includes every name in step 1, `AGENT_LLM_BADGE`, `MISTRAL_API_KEY` (branch-scoped, Sensitive), `HERALD_CARDS_BASE_URL` and `HERALD_PUBLIC_URL` = https://useherald.vercel.app.
Open: `repin:all` exits 1 on the revoked-token rejection instead of recording it (small fix for Claude Code). The Mistral key's account has no API subscription, so the live agent path answers 402 and the button runs SCRIPTED.

## Grok Bot round-2 live run, Fri 27 Nov 2026, about 8:00 AM WAT (done)

Evidence: `docs/evidence/e2e-2026-11-27-r2.md`. CI green on every r2 commit. Preview for cc47ff6 is READY and serves https://useherald.vercel.app. New env (Preview, branch-only, Sensitive): `HERALD_EURR_ENABLED=false`, `HERALD_EURR_PRICE_ATOMIC=100000`; `HERALD_PUBLISHERS` left unset.

| What | Result |
|---|---|
| `pnpm test:smoke:live` | all 21 checks passed |
| Stranger / Revoked / Borrowed | free tier / 403 step 3 / 403 step 9 |
| Badged (two runs) | admitted, 7 CCD each: [8fb7900b…](https://ccdexplorer.io/testnet/transaction/8fb7900b456c337196c67790d260fa6738dbd8278fe90601e5a061a7d05e84b4), [1ea0b44d…](https://ccdexplorer.io/testnet/transaction/1ea0b44d737e5f0d76408adeb4a676abbae5aaf00384abf2d21f7e097461bdcf); pass reused inside each run |
| Hosted AI agent, LIVE Gemini 3.1 Flash-Lite | paid 7 CCD: [b34c9f11…](https://ccdexplorer.io/testnet/transaction/b34c9f11ba39723aaa18c1427bb7c2c0bfb68c46dd8b092726c41410f0d88d5f) |
| Overlapping hosted run (SCRIPTED) | paid 7 CCD: [58873ee4…](https://ccdexplorer.io/testnet/transaction/58873ee4bc9e135cacccd8008ab5c10f9c7d3e0ab390a99d66bed1bfc0c1bf0b) |
| Anchors | [f8d0a624…](https://ccdexplorer.io/testnet/transaction/f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888), [82ef3e97…](https://ccdexplorer.io/testnet/transaction/82ef3e97edbedea94f536c1680750f72c86d76ff93772f3ceb08a9b7639f327f), [fe369e20…](https://ccdexplorer.io/testnet/transaction/fe369e20e2b81a579e6c3ef0810e7c8b4a9e92d7edb698beb27ccb4e35a0f44d) |
| Counter, /prove, /go-live, EURR door | 6 → 8; 200; 200; quote-only 402, payment refused |
| Ollama CLI LIVE run | ran, paid nothing (made-up slug, 404s) and then falsely claimed it paid; not committed as evidence. Fix in the private FIX_PROMPT_R2_FOLLOWUP, r2f(1) (outside the repo) |
| npm publish `herald-door` | published by levithefirst with approval (token in his env, not on the box): `herald-door@0.1.0` is `latest` on npm (https://www.npmjs.com/package/herald-door), next to a `0.0.0-stage` placeholder; a clean install imports fine (checked 27 Nov, ~9:05 AM WAT) |

## Grok Bot run after FIX_PROMPT_R2_FOLLOWUP, Fri 27 Nov 2026, about 9:00 AM WAT (done)

Evidence: `docs/evidence/e2e-2026-11-27-r2f.md`. CI green on r2f(1)–(6); useherald serves `673d793`.

| What | Result |
|---|---|
| Live smoke | all passed (scraper tile counter, /go-live at 390 px) |
| Fee backfill `--send` | 8 of 8 paid receipts fixed; none read 0.00 |
| Badged ×3 inside 15 min | one payment [8f1df1a6…](https://ccdexplorer.io/testnet/transaction/8f1df1a6416798454e706b0db9246d9b1a4abf9cac70df01af28495fb2bba579) (receipt fee 4.99 CCD), then pass reused, no new tx |
| Overlapping `/api/demo/llm` | second call 409 `wallet_busy`, no payment |
| Hosted Gemini LIVE ×2 | paid [7a380ae9…](https://ccdexplorer.io/testnet/transaction/7a380ae99a1f2a96aaccd3710b386bf22b82f3567322a0fc38e740d84f25f6de) and [e0ac066a…](https://ccdexplorer.io/testnet/transaction/e0ac066a7894764780c11e86d918024ceb5d71475dcec69457954ca1ee7c5f44); both times the model failed on its final turn (timeout / overloaded) and the summary said so honestly; the hosted agent does not reuse its pass across runs |
| Ollama CLI | `Outcome: not_paid`, honest, no money moved |
| /go-live | two 27 Nov rows Done, rest plan |

## Grok Bot run after FIX_PROMPT_R3, Fri 27 Nov 2026, about 9:00–9:50 PM WAT (done)

Evidence: `docs/evidence/e2e-2026-11-27-r3.md` and `docs/evidence/mainnet-check-2026-11-27.md`. r3(1)–r3(14) were checked live. `/go-live` now marks the mainnet log-only badge check Done. The agent's pass-reuse summary shows the buying tx link once (test in `test/agent-honesty.test.ts`). The submission fields are in `docs/SUBMISSION.md`, and an outreach draft (not sent) is in `docs/OUTREACH-DRAFT.md`.

**npm token:** stored at `/workspace/herald-secrets/npm-token.txt` (chmod 600, never print it), expires 27 Dec 2026. Use it with `export NPM_TOKEN="$(cat /workspace/herald-secrets/npm-token.txt)"` and `NPM_CONFIG_USERCONFIG=/tmp/npmrc-herald` (that file reads `${NPM_TOKEN}`). Renew it before 27 Dec 2026.

**npm 0.1.1: published** 27 Nov 2026, about 9:52 PM WAT, by Grok Bot with levithefirst's approval. `latest` is 0.1.1 (https://www.npmjs.com/package/herald-door). It carries the free-tier IP fix and `repository` / `homepage` / `bugs` metadata, and a clean install imports fine. The steps below were used and are kept for the next version.

~~npm 0.1.1 is not published yet.~~ levithefirst approved it on 27 Nov, but `NPM_TOKEN` isn't set in Grok Bot's shell, and `/tmp/npmrc-herald` only reads `${NPM_TOKEN}`. Grok Bot won't log in with a password. The gate passes on the current tree. To publish, in a shell where `NPM_TOKEN` is set:

```sh
cd packages/door && npm version 0.1.1 --no-git-tag-version && cd ../.. \
  && pnpm typecheck && pnpm typecheck:door && pnpm lint && pnpm test && pnpm check:door-tarball \
  && cd packages/door && NPM_CONFIG_USERCONFIG=/tmp/npmrc-herald pnpm publish --access public --no-git-checks
npm view herald-door dist-tags   # latest: 0.1.1
```

Then update the copy that names the version: `README.md:96`, `README.md:222`, `packages/door/README.md:11`, `docs/GO-LIVE.md:10` and `:81`, `docs/TEST.md:229` and `:299`. Then `pnpm lint:copy`, commit, push.

## After FIX_PROMPT_R3: commands Grok Bot runs, in order

Same setup as below (`CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy`, `BASE=https://useherald.vercel.app`, `S=/workspace/herald-secrets`). Pull the branch and wait for the preview to redeploy. Optional new env (Preview): `HERALD_LLM_FALLBACK_MODEL=gemini-flash-lite-latest` (the default already). Leave `HERALD_CHECK_NETWORK` unset on the deployment; it would switch `/api/check` to mainnet log-only. No DB migration to run: the new index `herald_receipts_at_id` and the `herald_locks` / `herald_demo_pass` tables create themselves on first use.

### 1. Live smoke (covers r3(4), r3(5), r3(7), r3(8), r3(9), r3(10), r3(13), r3(14))

```sh
SMOKE_BASE=$BASE pnpm test:smoke:live
#   all smoke checks passed, including:
#   first paint: /door's raw HTML agrees with /api/demo/status about the model
#   first paint: /'s raw HTML shows the real last run, not an empty state
#   /receipts: <KB> KB, <ms> ms (second load)       → at most 60 KB and 3000 ms
#   free tier: 200, 200, 200, 429 (counter: neon, neon, neon, neon)
```

If the free-tier line shows `memory`, `curl -s $BASE/api/health | jq .checks.counters` gives the database error. If it shows `neon` but no 429, the box's egress IP is rotating; run step 7 from a fixed IP.

### 2. Raw-HTML first paint (r3(4))

```sh
curl -s $BASE/door | grep -c "No model is configured"          # 0 (Gemini is configured)
curl -s $BASE/ | grep -c "No run on the current door yet"     # 0
curl -s $BASE/api/demo/status | jq .agent                     # {"ready": true, "liveModel": true}
```

### 3. The AI agent finishes its summary and reuses its pass (r3(1), r3(2))

On `$BASE/door`, untick Replay: the agent button reads "Run live (pays 7 testnet CCD)". Press it. Expected: LIVE, one payment, and the model's own three sentences with the tx link, or the line "Paid 7 CCD and read "…" (tx …). The model was too busy to write its own summary, so this line comes from the tool results." in normal (not red) text, plus a "Time: model … s · tools … s · summary … s" line. Reload: the button now reads "Run live (pass reused, no new payment)". Press it: "Pass reused, no new payment (bought in tx …)" and no new tx on `/receipts`.

### 4. /receipts cold timing (r3(10))

```sh
for i in 1 2; do curl -s -o /dev/null -w '%{http_code} %{time_total}s %{size_download}B\n' $BASE/receipts; done
#   200 <3 s  <61440B, both lines; paste the first (cold) one into docs/TEST.md under r3(10)
```

### 5. Mainnet badge check, log-only (r3(11))

```sh
pnpm check:mainnet-badge -- --write docs/evidence/mainnet-check-$(date +%F).md
#   Registry: `<10082,0>` on mainnet …, Agents registered on mainnet: <n>
#   Herald has no mainnet badge of its own, and none was given, so no badge was checked.
git add docs/evidence/mainnet-check-*.md && git commit -m "evidence: mainnet log-only badge check" && git push
```

Read-only (hosted MCP, HTTPS), no key, no money. Then change the `/go-live` "Before judging" item to "done" with the evidence path (docs/GO-LIVE.md, then `pnpm build` regenerates the page).

### 6. EURR quote without a badge (r3(13))

```sh
curl -si $BASE/api/p/dispatch-eurr/fast-lane | grep -iE "^HTTP|x-herald-quote"
#   HTTP/2 403, x-herald-quote-only: true, x-herald-quote-asset: EURR, x-herald-quote-amount: 0.1, x-herald-quote-payto: 4dGm…
```

### 7. Free-tier 429 from the box (r3(14))

```sh
for i in 1 2 3 4; do curl -s -o /dev/null -D - $BASE/api/crawl/fast-lane | grep -iE "^HTTP/2|x-herald-free-remaining|x-herald-counter" | tr -d '\r' | tr '\n' ' '; echo; done
#   200 remaining 2 neon / 200 remaining 1 neon / 200 remaining 0 neon / 429 neon
```

### 8. Receipts say their cause (r3(12))

Open `$BASE/receipts`: no row reads only "The payment didn't check out."; the old 26 Nov `api` rows for `JyP9YVUw…` and the 27 Nov `demo:llm-live` refusal read their cause or "…(no detail was recorded for this older row)."

### 9. Optional: link a key to the Badged visitor (r3(8))

Only if levithefirst wants a second CIS-8 example. It needs an Ethereum key for the Badged visitor, then the same two commands as the agent-llm link: `HERALD_AGENT_ETH_KEY_FILE=$S/visitor-badged-eth.json pnpm cis8:link -- --export $S/visitor-badged.export`, then `pnpm set-external-reference -- --token 1524 --export $S/visitor-badged.export`. Don't do it unless asked.

### For levithefirst: record a real Browser Wallet proof (r3(9))

1. Install the Concordium Browser Wallet in Chrome, switch it to testnet, and add the identity that owns Herald's badge.
2. Open `https://useherald.vercel.app/prove/JyP9YWaRAYoD7Uj4rKAsi` and press "Prove with Concordium Browser Wallet". Approve the request (it shows only "over 18").
3. Expect "Proved", the statement `dob<=…` and a block hash. Then `curl -s $BASE/api/id/attestation/JyP9YWaRAYoD7Uj4rKAsi | jq '{format, reverified, anchor}'` gives `"web3id-v0"`, `true`, and an anchor.
4. Commit `docs/evidence/wallet-proof-<date>.md` with that output and a screenshot path, and mark the `/go-live` "Before judging" item done.

## After FIX_PROMPT_R2_FOLLOWUP: commands Grok Bot runs, in order

Same setup as the section below (`CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy`, `BASE=https://useherald.vercel.app`, `S=/workspace/herald-secrets`). Pull the branch, wait for the preview to redeploy. No new env names are required; `HERALD_NETWORK` and `HERALD_MAINNET_ENABLED` stay unset.

### 1. Live smoke

```sh
SMOKE_BASE=$BASE pnpm test:smoke:live
#   all smoke checks passed (now also: the Anonymous scraper tile shows "Turned away to the free tier N times")
```

### 2. Fix the 0.00 fee on existing paid receipts (r2f(4))

```sh
HERALD_ADMIN_TOKEN=$(cat $S/admin-token) pnpm receipts:backfill-fees -- --base $BASE
#   would_fix  b34c9f11…  Paid 7 CCD · fee Herald sponsored 0.00 CCD · …
#              → Paid 7 CCD · fee Herald sponsored 5.00 CCD · net to publisher 7 CCD, net cost to Herald 5.00 CCD
#   DRY RUN: <n> paid receipts, <k> would be fixed, …
HERALD_ADMIN_TOKEN=$(cat $S/admin-token) pnpm receipts:backfill-fees -- --base $BASE --send
#   SENT: … <k> fixed, 0 unreadable
```

Use whichever file holds the admin token. Then open `$BASE/receipts`: every paid row says about 5.00 CCD, none 0.00.

### 3. Pass reuse across demo runs (r2f(3)) and a fresh fee (r2f(4))

```sh
for i in 1 2; do curl -sN -X POST $BASE/api/demo/run -H 'content-type: application/json' -d '{"visitor":"badged"}' | tail -n 1; echo; done
```

Expected: the first run pays 7 CCD (a new tx; its receipt says "fee Herald sponsored 5.00 CCD", or about that); the second ends with `"passReused":true` and no new tx. If the pass from step 2's era is still alive, both runs may reuse it; that's fine.

### 4. One run per wallet (r2f(2))

```sh
(curl -sN -X POST $BASE/api/demo/llm | tail -n 1 > /tmp/llm-a.txt &) ; sleep 1; curl -s -X POST $BASE/api/demo/llm -w '\n%{http_code}\n' | tail -n 2
```

Expected: the second call either waits and then runs after the first, or answers `409` with "Another run is using this agent's wallet right now. Try again in a minute." It never produces a second payment from the same nonce. Close a browser tab mid-run on `/door`: the receipts show no SCRIPTED payment after it.

### 5. Ollama CLI run, honest even when the model goes wrong (r2f(1))

Same command as step 5 below, plus `DATABASE_URL=$(cat $S/database-url)` so the CLI shares the hosted wallet lock. Expected: `Outcome: paid` with a `tx:` line, or, if the 3B model picks a slug that doesn't exist, `Outcome: not_paid` and a summary starting "I didn't pay: the article I asked for (…) doesn't exist (404)." with no explorer link. Commit `docs/evidence/agent-live-<date>.md` only for a run that paid.

### 6. Check /go-live

`$BASE/go-live` shows two rows dated 27 Nov 2026 marked **Done** (mainnet registry addresses read, evidence `docs/evidence/mainnet-registry-2026-11-27.md`; mainnet config behind a flag that stays off), every later row still a plan, and the "What a first outside publisher gets" paragraph. To re-read the mainnet addresses yourself (read-only, no key): `pnpm read:mainnet-registry`.

## After FIX_PROMPT_R2: commands Grok Bot runs, in order

Every command runs on the box from the repo root, on branch `ccr-fa6a4ebd-3qac2c` (pull first), with:

```sh
export CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy
export BASE=https://useherald.vercel.app
S=/workspace/herald-secrets
```

Secrets are read from `$S` by path. Nothing below prints a key. The stable URL is `https://useherald.vercel.app`, which serves this branch's preview. Never delete, rename or force-push the branch.

### 1. New env names (Preview scope, branch `ccr-fa6a4ebd-3qac2c`), then redeploy the branch

| Name | Value | Sensitive |
|---|---|---|
| `HERALD_PUBLISHERS` | leave empty (the Dispatch and the EURR quote door are built in; an outside entry needs levithefirst's OK) | no |
| `HERALD_EURR_ENABLED` | `false` | no |
| `HERALD_EURR_PRICE_ATOMIC` | `100000` (0.10 EURR) | no |

Already set and still used: `HERALD_LLM_PROVIDER=google`, `HERALD_LLM_API_KEY`, `HERALD_LLM_MODEL=gemini-3.1-flash-lite`, `HERALD_LLM_LABEL`, `HERALD_LLM_ORDER=google,mistral`, `FACILITATOR_SPONSOR_WALLET_EXPORT_B64` (the anchors in step 4 are sent from the sponsor), `DATABASE_URL`. `HERALD_LLM_BASE_URL` is ignored for `google` and can stay. No AI Gateway variables anywhere.

Expected after the redeploy: `curl -s $BASE/api/health | jq .price` shows `"ok": true, "display": "7 CCD"`; `curl -s $BASE/api/crawl | jq '.articles | length'` is `8`; `curl -s -o /dev/null -w '%{http_code}\n' $BASE/go-live` and `$BASE/prove/JyP9YVUwEXJHHMVD1FZNJ` both `200`.

### 2. Live smoke against the stable domain

```sh
SMOKE_BASE=$BASE pnpm test:smoke:live
#   ok    … (every line), ending "all smoke checks passed"
```

It covers BYO badge with the real 402 terms, replays on the current schema only, the publisher proxy, the EURR quote banner and refused payment, `/go-live` and `/prove/<badge>` at 390 px, and two badge-less knocks raising `refusedWithoutBadge` by at least two. If that last one fails, `vercel logs` should show a `[counters] … failed` line saying why.

### 3. Fresh live run of all five visitors, so the replays are current

```sh
for v in stranger revoked borrowed badged badged; do curl -sN -X POST $BASE/api/demo/run -H 'content-type: application/json' -d "{\"visitor\":\"$v\"}" | tail -n 2; echo; done
curl -sN -X POST $BASE/api/demo/llm | tail -n 3
```

Expected: stranger free-tier teaser or 429; revoked 403 at "active"; borrowed 403 at "payer"; the first badged run pays 7 CCD once (a tx to `4dGmvZdx…`), the second is admitted on the pass with no new tx; the AI agent line says `LIVE: Gemini 3.1 Flash-Lite (Google AI Studio free tier)` or, if Gemini is busy, `SCRIPTED: …` once, never both. Then `curl -s $BASE/api/demo/last | jq '[.last[] | select(. != null) | .schemaVersion]'` is all `2`. Commit the output as `docs/evidence/e2e-<date>-r2.md`.

### 4. Anchor the existing attestations

```sh
DATABASE_URL=$(cat $S/database-url) FACILITATOR_SPONSOR_WALLET_EXPORT=$S/facilitator-sponsor.export \
  pnpm anchor:attestations -- --dry-run true
#   3 attestation(s) without an anchor
#   would anchor JyP9YVUwEXJHHMVD1FZNJ (104 bytes): herald:attest:v1:JyP9YVUwEXJHHMVD1FZNJ:<sha256>   (one line each)
DATABASE_URL=$(cat $S/database-url) FACILITATOR_SPONSOR_WALLET_EXPORT=$S/facilitator-sponsor.export \
  pnpm anchor:attestations
#   anchored <badge> (104 bytes) tx=<hash> https://ccdexplorer.io/testnet/transaction/<hash>   (each), then "done"
curl -s $BASE/api/check/JyP9YVUwEXJHHMVD1FZNJ | jq '.checks[] | select(.id=="person") | .evidence | {anchorTx, anchor}'
#   anchorTx = the CCDExplorer link, anchor = null
```

Use whichever file names hold the database URL and the sponsor export on the box. A row that prints `pending` is retried by the door on its next re-check; re-run the script to try again.

### 5. LIVE CLI agent run with Ollama (no card)

```sh
OLLAMA_HOST=127.0.0.1:11434 nohup ~/.local/ollama/bin/ollama serve > ~/.local/ollama/serve.log 2>&1 &   # if it isn't running
HERALD_LLM_PROVIDER=openai-compatible HERALD_LLM_BASE_URL=http://127.0.0.1:11434/v1 HERALD_LLM_MODEL=qwen2.5:3b \
HERALD_LLM_LABEL="Ollama on my machine · qwen2.5:3b" HERALD_LLM_ORDER=openai-compatible \
AGENT_LLM_WALLET_EXPORT=$S/agent-llm.export AGENT_LLM_BADGE=JyP9Yc3ppgHrG6uzTNRAd \
  pnpm agent:llm -- --base $BASE | tee docs/evidence/agent-live-$(date +%F).md
#   Starting the agent…
#   LIVE: Ollama on my machine · qwen2.5:3b
#   → read_index, → quote, → pay_and_read, then a three-sentence summary ending in https://ccdexplorer.io/testnet/transaction/…
#   Provider used: Ollama on my machine · qwen2.5:3b
```

A 3B model sometimes picks a wrong tool; after two wrong picks the run ends "The model got lost" without paying. Run it again. Commit the evidence file only for a LIVE run that paid.

### 6. /prove/<badge> check

Open `$BASE/prove/JyP9YVUwEXJHHMVD1FZNJ` in a browser without the wallet: the page explains the proof in two lines and, after the button, shows the Chrome Web Store link and the `pnpm id:attest` fallback. With the Concordium Browser Wallet (testnet, the Badged visitor's identity): press the button, approve, and expect "Proved", a statement `dob<=…`, and a block hash. Then:

```sh
curl -s $BASE/api/id/attestation/JyP9YVUwEXJHHMVD1FZNJ | jq '{format, reverified, anchor}'
#   "web3id-v0", true, {"status": "pending" or "anchored", …}
```

A wallet proof replaces the CLI one for that badge, which is fine (30 days either way).

### 7. Re-pin check (only if cards changed)

`pnpm repin:all -- --base $BASE --agent-llm-token 1530` (dry run) should print "bytes match" on every line. With `--send`, the revoked token now prints "the contract refused the update for a revoked token (tx …). Recorded, not fatal." and the script exits 0.

### 8. Tables

Add the anchor txs, the new e2e tx and the agent-live tx to the Tx table above.

## Approvals that stay with levithefirst (none of these are done)

- Any outside publisher or API behind the door (a `HERALD_PUBLISHERS` entry), and any message asking someone to join.
- ~~Publishing `herald-door` to npm~~ Done by levithefirst, 27 Nov 2026: `herald-door@0.1.0` is `latest` (https://www.npmjs.com/package/herald-door). Further versions still need his OK.
- Submitting the PLT issuance form for HTUSD and the Discord ask for test EURR (links in "Live LLM and test stablecoin" above; levithefirst submits). Once a token lands: `HERALD_EURR_ENABLED=true` for EURR, or `HERALD_PRICE_ASSET=HTUSD` with `HERALD_PRICE_ATOMIC` for HTUSD.
- A hosted LLM key with no card, if the Gemini free tier isn't enough.
- Mainnet, any production deploy, making the repo public, uploading the video, the Encode submission, the X post.
- Reading the three new Dispatch posts (`content/articles/building-on-a-phone.md`, `testnet-faucets.md`, `pay-per-crawl-small-sites.md`). They're written in levithefirst's voice; check the personal details are right before anyone else reads them.
