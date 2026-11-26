# Herald handoff

Kept current after every milestone. Public data only. Never paste a key, export file, or token here.

## Done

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

- Headless Concordium ID proof works: a VerifiablePresentationV1 account proof "dob ≤ today − 18y" was generated on the box for the Badged visitor's account (recipe in `docs/FIX_PROMPT.md`). Verification needs gRPC, so it runs on Vercel.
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
2. Review the copy in `docs/ENCODE-COPY.md` and `docs/X-POST.md` (both first person, both drafts).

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

Audits: Sensei 32/40, Promptah panel 0/6 for top 3, Tester 77/100. Claude Code prompt: `docs/FIX_PROMPT_R2.md`. Grok Bot prep: a legacy web3-id presentation (browser-wallet format) generated headless, saved as the public fixture `test/fixtures/legacy-vp-visitor-badged.json` (fixed test challenge, birthday not revealed); a local Ollama model (`qwen2.5:3b`, OpenAI-compatible API on 127.0.0.1:11434, box only) for a LIVE CLI agent run with no card; tool calling checked. Start it with `OLLAMA_HOST=127.0.0.1:11434 nohup ~/.local/ollama/bin/ollama serve > ~/.local/ollama/serve.log 2>&1 &` if it isn't running (the Ollama registry download is blocked on this box; the model was built from the Hugging Face GGUF in `~/.local/ollama/models`).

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

## After FIX_PROMPT: commands Grok Bot runs, in order

Every command runs on the box from the repo root with:

```sh
export CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy
export BASE=https://herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app
S=/workspace/herald-secrets
```

Secrets are read from `$S` by path. Nothing below prints a key. The stable URL is `https://useherald.vercel.app`; never use any `levithefirst.xyz` or `heraldxyz` address.

**Read this first.** Once this branch deploys, the door's person step (step 7) needs a Concordium ID attestation for each badge. Until step 4 below runs, the live door refuses every badge at step 7, the Badged crawler included. Run step 4 right after step 1.

### 1. Vercel env vars (Preview scope only), then redeploy the branch preview

| Name | Value | Sensitive |
|---|---|---|
| `HERALD_PUBLISHER_PAYTO_ADDRESS` | `4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6` | no |
| `HERALD_PRICE_MICROCCD` | `7000000` | no |
| `HERALD_FEE_FLOOR_MICROCCD` | `5200000` | no |
| `HERALD_PRICE_ASSET` | `CCD` | no |
| `HERALD_PASS_SECRET` | 32 random bytes (`openssl rand -hex 32`) | **yes** |
| `HERALD_DOOR_MODE` | `enforce` | no |
| `HERALD_FREE_TIER_PER_HOUR` | `3` | no |
| `VISITOR_MAX_PAY_ATOMIC` | `10000000` | no |
| `AGENT_LLM_WALLET_EXPORT_B64` | `base64 -w0 $S/agent-llm.export` | **yes** |
| `AGENT_LLM_BADGE` | after step 2 | no |
| `AGENT_LLM_BUDGET_CCD` | `10` | no |
| `MISTRAL_API_KEY` | only if levithefirst provides one; without it the "Real AI agent" runs the labelled SCRIPTED fallback | **yes** |
| `MISTRAL_MODEL` | `mistral-small-latest` | no |
| `HERALD_CARDS_BASE_URL` | leave unset until step 8 | no |

No AI Gateway variables: the agent calls Mistral directly. Expected after redeploy: `curl $BASE/api/health` shows `"price": {"ok": true, "display": "7 CCD", ...}`; `curl $BASE/api/crawl` lists five articles at 7 CCD with the publisher payTo.

Fund check: the Badged visitor and the agent need at least 7 testnet CCD per paid run (`curl -H "authorization: Bearer $HERALD_ADMIN_TOKEN" $BASE/api/admin/selftest` shows balances).

### 2. Register the AI agent (agent-llm, credential index 6)

Its pass-1 card is already in the repo: `public/cards/agent-llm-v1.json`, `agent_uri` `https://useherald.vercel.app/cards/agent-llm-v1.json`, hash `e483f543d32161090e697b303b30b8a2f5bf4f662cb478dcfb518bea207a2e0d`.

```sh
curl -s https://useherald.vercel.app/cards/agent-llm-v1.json | sha256sum          # e483f543… (the domain serves this branch)
AGENT_LLM_WALLET_EXPORT=$S/agent-llm.export pnpm register-agent -- --name agent-llm
#   FINALIZED tx …, token_id: <T>, badge: <B>
AGENT_LLM_WALLET_EXPORT=$S/agent-llm.export pnpm build-card -- --name agent-llm --base-url https://useherald.vercel.app --token-id <T>
git add public/cards && git commit -m "cards: agent-llm v2" && git push                  # wait for the preview to redeploy
AGENT_LLM_WALLET_EXPORT=$S/agent-llm.export pnpm pin-card -- --name agent-llm --token-id <T>
#   FINALIZED tx …, then: check_badge <B>: badge_valid=true, issues=0
pnpm mcp get_agent_wallet token_id=<T>                                                 # agent_wallet = 4exgFq6k…: already right, no set-agent-wallet needed
```

Set `AGENT_LLM_BADGE=<B>` in Vercel (Preview) and redeploy.

### 3. CIS-8 link for the agent's Ethereum key

```sh
HERALD_AGENT_ETH_KEY_FILE=$S/agent-llm-eth.json pnpm cis8:link -- --export $S/agent-llm.export
#   cis8 linked 0x45108612cde210a3f6af973a2b9bc0200ea003fb → 4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ tx …
HERALD_AGENT_ETH_KEY_FILE=$S/agent-llm-eth.json pnpm set-external-reference -- --token <T> --export $S/agent-llm.export
#   FINALIZED tx …, external_reference set on token <T>: Cis8 0x4510…
curl -s $BASE/api/check/<B> | jq '.checks[] | select(.id=="linked") | .detail'
#   "Also runs as 0x4510…03fb on Ethereum (CIS-8, signature-checked on chain)."
```

Both scripts call `tools/list` first and stop if any CIS-8 tool changed. Use `--dry-run` to see the payloads without sending.

### 4. Concordium ID proofs (run right after step 1)

```sh
export HERALD_ID_SEED_FILE=$S/seed-phrase.txt HERALD_ID_OBJECT_FILE=$S/identity-object.json
pnpm id:attest -- --base $BASE --badge JyP9YVUwEXJHHMVD1FZNJ --cred-index 3     # Badged visitor
pnpm id:attest -- --base $BASE --badge JyP9YWaRAYoD7Uj4rKAsi --cred-index 0     # Herald
pnpm id:attest -- --base $BASE --badge <B> --cred-index 6                       # agent-llm, after step 2
#   attested badge=… owner=… statement=dob<=… block=… reverified=true   (each)
```

Don't attest the revoked badge. If one fails with a binding message (for example "The proof came from an account that doesn't own this badge."), check the credential index against the account table above.

### 5. Check the proof at the door

```sh
curl -s $BASE/api/check/JyP9YVUwEXJHHMVD1FZNJ | jq '.checks[] | select(.id=="person")'
#   status "pass", detail "Owner proved 18+ with Concordium ID (zero-knowledge, birthday not shown).",
#   evidence.proof "dob<=…", evidence.reverified true
curl -s $BASE/api/id/attestation/JyP9YVUwEXJHHMVD1FZNJ | jq '{statement, reverified}'
```

### 6. Live e2e on the publisher API

```sh
VISITOR_BADGED_WALLET_EXPORT=$S/visitor-badged.export VISITOR_STRANGER_WALLET_EXPORT=$S/visitor-stranger.export \
VISITOR_BADGED_BADGE=JyP9YVUwEXJHHMVD1FZNJ VISITOR_REVOKED_BADGE=JyP9YUPTJVoMTEFUo5pVZ \
  pnpm e2e:testnet $BASE/api/crawl/payer-binding
```

Expected, five rows all `as expected`: stranger `200` (free tier teaser) or `429`; revoked `403` at `active`; borrowed `403` at `payer`; badged `200` with a tx paying 7 CCD to `4dGmvZdx…`; "badged (pass reuse)" `200` with no new tx. Commit `docs/evidence/e2e-<date>.md`.

### 7. The AI agent

```sh
AGENT_LLM_WALLET_EXPORT=$S/agent-llm.export AGENT_LLM_BADGE=<B> pnpm agent:llm -- --base $BASE
#   LIVE agent (mistral-small-latest) or SCRIPTED agent: MISTRAL_API_KEY is not set
#   → read_index, → quote, → pay_and_read, then a three-sentence summary and tx: https://ccdexplorer.io/testnet/transaction/…
```

Or press "Run it" in the "Real AI agent" panel on `$BASE/door`. Commit the output as `docs/evidence/agent-<date>.md`.

### 8. Stable URL and re-pin

Set `HERALD_CARDS_BASE_URL=https://useherald.vercel.app` and `HERALD_PUBLIC_URL=https://useherald.vercel.app` (Preview scope) and redeploy the branch. The v3 cards are already committed.

```sh
pnpm repin:all -- --base https://useherald.vercel.app --agent-llm-token <T>              # dry run: every line "bytes match"
HERALD_OWNER_WALLET_EXPORT=$S/herald-owner.export VISITOR_BADGED_WALLET_EXPORT=$S/visitor-badged.export \
VISITOR_REVOKED_WALLET_EXPORT=$S/visitor-revoked.export AGENT_LLM_WALLET_EXPORT=$S/agent-llm.export \
  pnpm repin:all -- --base https://useherald.vercel.app --agent-llm-token <T> --send
```

Expected: `FINALIZED` for herald, visitor-badged and agent-llm, then `check_badge …: badge_valid=true, issues=0` for each live badge. The revoked token either finalizes or prints "the contract refused the update for a revoked token … Recorded, not fatal." agent-llm needs no re-pin if step 2 already pinned it on this base (the plan shows it). Update the Badges table with the new card URLs.

### 9. Lighthouse

Mobile Lighthouse on `$BASE/`, `$BASE/door`, `$BASE/crawl`; paste the four scores per page into `docs/TEST.md`.

### 10. Tables

Fill the Accounts, Badges and Tx tables above with the agent-llm token and badge, the CIS-8 link tx, the set-external-reference tx, every attestation block, the e2e and agent tx hashes, and the re-pin txs.

### Things that still need levithefirst's explicit OK

- Making the repo public
- Any production deploy (the stable domain serves the branch preview; nothing here touches production)
- Uploading the demo video
- Submitting on Encode
- Posting on X
- A `MISTRAL_API_KEY`, if you want the AI agent live instead of SCRIPTED
