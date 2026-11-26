# Herald handoff

Kept current after every milestone. Public data only. Never paste a key, export file, or token here.

## Done

- M0: Next.js 16 + Tailwind 4 skeleton, brand tokens, fonts, brand files vectorized from the supplied logo, `.gitignore`, `.env.example`, `check:secrets`, CI, testnet-only config, MIT licence.
- M1: registry client with zod schemas and 429 retry, tools/list drift check, badge pipeline (steps 1 to 6), `/api/check/{badge}` live against testnet, `/api/health`.
- M4: `/` (vellum), `/door` (hall, streamed checks, REPLAY toggle, balances), `/receipts`, `/agents`, demo runner `POST /api/demo/run` with per-IP and daily limits, `/api/demo/status`, `/api/demo/last`.
- M3: in-process x402 facilitator (sponsor = Herald's testnet account), door `/api/door/headline` with all 10 steps, payer binding, receipts (Neon or labelled in-memory), visitor CLI `agents/visitor.ts`, `pnpm e2e:testnet`, `/api/admin/selftest` for gRPC checks inside the deployment.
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

1. Create the five testnet accounts, fund them from the faucet, export them. Put the `_B64` values in Vercel as Sensitive env vars. Expected: none printed anywhere.
2. Run the sequence in `docs/REGISTER.md` sections 1 to 3 on the box. Expected: each `register-agent` prints `FINALIZED tx …`, a `token_id` and a badge; each `pin-card` ends with `check_badge …: badge_valid=true, issues=0`; `revoke-agent` prints `FINALIZED`.
3. Fill the three tables above with public addresses, badges and tx hashes.
4. On a preview deployment with all env vars set: `curl -H "authorization: Bearer $HERALD_ADMIN_TOKEN" $BASE/api/admin/selftest`. Expected: `ok: true`, block height, IdP list, balances.
5. `CONCORDIUM_NETWORK=testnet pnpm e2e:testnet $BASE/api/door/headline` with the three visitor exports and two badges in the box env. Expected: 4 rows, all `as expected`, a tx hash for `badged`. It writes `docs/evidence/e2e-<date>.md`; commit that file.

## Waiting on levithefirst

1. Approve the one public exception: the Vercel deployment that hosts `/.well-known/agent-card.json` and `/cards/*` needs Deployment Protection off (or a public alias) so the registry can hash the cards. Until then everything is built and tested against recorded fixtures.

6. Run Lighthouse (mobile) against the preview for `/` and `/door` and paste the four scores into `docs/TEST.md`. Local runs: a11y/BP/SEO 100, performance 83 to 94 (sandbox CPU noise).

## Things that need levithefirst's explicit OK

- Making the repo public
- A production domain / production deploy
- Uploading the demo video
- Submitting on Encode
- Posting on X
