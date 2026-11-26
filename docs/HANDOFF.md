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
| Herald owner | _waiting on Grok Bot_ |
| Herald payTo | _waiting on Grok Bot_ |
| Facilitator sponsor | _waiting on Grok Bot_ |
| Badged visitor | _waiting on Grok Bot_ |
| Revoked visitor | _waiting on Grok Bot_ |
| Stranger | _waiting on Grok Bot_ |

## Badges and card URLs

| Agent | token_id | Badge | Card URL |
|---|---|---|---|
| Herald | | | |
| Badged visitor | | | |
| Revoked visitor | | | |

## Tx hashes (CCDExplorer)

| What | Tx |
|---|---|
| Herald register | |
| Herald pin v2 | |
| Badged register / pin | |
| Revoked register / pin / revoke | |
| First paid admission | |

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
