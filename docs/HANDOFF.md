# Herald handoff

Kept current after every milestone. Public data only. Never paste a key, export file, or token here.

## Done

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
