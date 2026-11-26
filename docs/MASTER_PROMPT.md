
# Herald: build it from an empty repo to submission-ready

You are building **Herald** in this repository (`levithefirst/herald`, private). Work through the whole prompt in order, commit after each milestone, and do not stop at a milestone unless a **STOP** line tells you to. When a step needs something only a human or Grok Bot can provide (a signed transaction, a deployed URL, the logo), finish everything around it, write the exact handoff into `docs/HANDOFF.md`, and carry on with the next item that is not blocked.

## Who, what, when

- Builder: **levithefirst**, solo, working from a Pixel 7 through Claude Code on the web. There is no laptop. Everything must build, test and deploy from the cloud. No Docker, no local node, no browser extension in the build loop.
- Hackathon: Concordium Trusted Agents Hackathon (Encode Club), https://www.encodeclub.com/programmes/concordium-trusted-agents-hackathon
- Deadline: **Wed 9 Dec 2026, 23:59 UTC = Thu 10 Dec 2026, 12:59 AM WAT.** Internal target: submission-ready by **Tue 8 Dec, 6:00 PM WAT**. The Encode platform locks at the deadline.
- Pitch (use exactly): **"Herald is the doorman for AI agents. It checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is."**

## Non-negotiable rules

1. **Testnet only.** Concordium testnet, network id `ccd:4221332d34e1694168c2a0c0b3fd0f27`. Any key you touch is a throwaway testnet key. No mainnet code path is enabled; mainnet is a documented switch in `docs/GO-LIVE.md`, nothing more.
2. **No secrets in git.** Only `.env.example` with names and comments. Add `.env*` (except `.env.example`), `*.export`, `*.json.key`, `wallet*.json`, and `keys/` to `.gitignore` in the first commit. Add a `pnpm check:secrets` script (gitleaks via `npx`, or a regex scan for Concordium key exports, 64-hex private keys, `ghp_`, `github_pat_`, `sk-`) and run it before every commit.
3. **Never print a secret.** Not in logs, test output, error messages, the UI or the chat. Log only public addresses, tx hashes and badge strings. If an env var holds a key, refer to it by name only.
4. **Nothing goes public without Fluid's explicit OK.** Do not make the repo public, do not deploy to a production domain, do not post, do not submit anything. Prepare everything; humans flip the switches. One known exception that levithefirst must approve once: the Agent Card URLs (`/.well-known/agent-card.json`, `/cards/*`) must be publicly reachable for the registry to hash them, so the Vercel deployment that hosts them needs Deployment Protection off (or a public alias). Until he approves that, build against fixtures and note it in HANDOFF.
5. **Name on any form, licence, footer or copy: `levithefirst`.**
6. **All public copy is first-person, human, plain.** README intro, landing page, demo script voice-over, Encode answers, X post draft. Open the long-form copy with this line or a close variant: *"I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real, accountable person stands behind it, before it could pay to get in?"* Short sentences, concrete nouns. Banned: "excited to share", "in today's rapidly evolving", "revolutionize", "seamless", "leverage", "unlock", "game-changer", "empower", em-dash-stacked slogans, emoji bullets.
7. **No mocks in the judged path.** The live demo hits testnet for real. A "replay last run" mode is allowed only when it is labelled `REPLAY` on screen.
8. **Scope discipline.** One loop, done perfectly. No escrow, invoicing, savings circles, marketplace, dispute board, leaderboard, new token, or custom CIS-8004 contract.

## Verified facts (checked Thu 26 Nov 2026, use these, do not guess)

Hosted Agent Registry MCP (holds no keys, open CORS, rate-limited per IP, no auth):
- MCP endpoint (JSON-RPC 2.0, streamable HTTP): `https://agent-registry-mcp.concordium.com/mcp`. Pass `"network": "testnet"` in every tool call's arguments.
- REST twins: `GET /v1/check-badge/{badge|account}` (alias `/v1/badge-check/{id}`), `GET /v1/verify-agent-card/{badge}`, `GET /v1/get-badge-JSON/{badge}`, `GET /v1/build-set-agent-uri/{badge}?metadata_hash_hex=&agent_uri=&sender=`. `GET /healthz`. `GET /openapi.json`. Network is resolved from the badge.
- Errors: JSON `{error, message}`; `400` bad id, `404` no agent, `409` revoked, `429` with `Retry-After`.
- Indexer (list/search/history): `https://agent-registry-indexer.concordium.com/`.
- Tools that exist today (41): `agent_by_external_reference, agent_by_token_address, agent_history, agent_of, agent_registry_capabilities, agents_by_owner, build_agent_badge, build_agent_card, build_cis8_canonical_bytes, build_cis8_register, build_cis8_revoke, build_cis8_update_metadata, build_register, build_revoke, build_set_agent_uri, build_set_agent_wallet, build_set_external_reference, build_set_external_registries, build_set_metadata, build_transfer, build_transfer_admin, build_update_operator, build_upgrade, check_account_badges, check_badge, contract_info, get_agent_wallet, get_agent_wallet_nonce, get_badge_json, get_metadata, is_active, list_agents, network_status, owner_of_key, parse_token_address, recent_registrations, recent_transfers, search_agents, set_agent_wallet_canonical_bytes, token_address, verify_agent_card`. Call `tools/list` once at startup of your work and fail loudly if any tool you depend on is missing or its input schema changed.
- Builder tools return `{ hex, schema_json }` (the wire-encoded contract-update parameter). You turn that into an `Update` (contract update) account transaction to the registry contract with `@concordium/web-sdk`, sign with the owner key, and submit over gRPC.

Testnet contracts (from `contract_info` with `network: testnet`, today):
- CIS-8004 Agent Registry **`<12802,0>`**, CIS-8 External Key Registry **`<12801,0>`**. Mainnet is `<10082,0>` / `<10081,0>`. Never hard-code mainnet values into testnet logic. Read `contract_info` at build time and in a health check, and keep the trusted-registry allow-list in config.
- gRPC: `grpc.testnet.concordium.com:20000` (TLS). Explorer base from `contract_info`: `https://testnet.ccdscan.io`; `@x402/concordium` ships `getExplorerTxUrl()` / `getExplorerAccountUrl()` pointing at `https://ccdexplorer.io/testnet`. The Encode form asks for a **CCDExplorer** link, so default to `ccdexplorer.io/testnet` links and show the CCDScan link beside it.
- A real `check_badge` response looks like `{ token_id, token_address, agent_uri, http_status, card_sha256, on_chain: { owner_account, status, agent_uri, metadata_hash_hex }, checks: { on_chain_agent_found, status_active, has_agent_uri, card_fetched, hash_matches_on_chain, badge_present, badge_well_formed }, badge_valid, issues: [{severity, field, message, expected, actual}], network, expected: { chain, contracts } }`. Badge `JyP9TtQC3HCNrTYR3sc2T` (testnet token 0, someone else's) currently fails on card 404 + hash mismatch + no badge block. Use it only as a read-only test fixture for the "card swapped / broken" refusal; do not depend on it in the demo.

Badge and card:
- A badge is the Base58Check CIS-2 token address of the agent's CIS-8004 NFT (short form, e.g. `Mf22soLh1NuZYFgBK8iSs`), or CAIP-19 `ccd:<chain>/cis-2:<short>`. `@concordium/web-sdk` has `tokenAddressToBase58` / `tokenAddressFromBase58`.
- Verification steps (docs): parse → contract is a CIS-8004 registry you trust → `agent_of` / `agent_by_token_address` → `status = Active` → fetch `agent_uri`, SHA-256 of the **raw response bytes** equals on-chain `metadata_hash` → optional CIS-8 key check.
- The Agent Card is one JSON document that is both an ERC-8004 registration file (`type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1"`, `services`, `x402Support`, `active`, `registrations: [{agentId, agentRegistry: "ccd:<chain>:12802.0"}]`) and an A2A v1.0 Agent Card (`name`, `description`, `version`, `provider`, `supportedInterfaces`, `capabilities`, `defaultInputModes`, `defaultOutputModes`, `skills`). The badge goes in `capabilities.extensions[]` with `uri: "https://docs.concordium.com/a2a-extensions/concordium-badge/v1"`. Never put it at the top level.
- New agents are a **two-pass flow**: `build_agent_card` (badge has `tokenAddress: null`) → host → `build_register` → sign → get `token_id` → `get_badge_json` or `build_agent_badge` to add the real badge → re-host at a **new versioned URL** → `build_set_agent_uri` with both `agent_uri` and `metadata_hash_hex` in one tx → `check_badge` must return `badge_valid: true` with empty `issues`.
- Serve the card bytes exactly as hashed: store the card as a static file and serve it with `Content-Type: application/json`, no reformatting, no trailing-newline drift, no compression transforms that change the body. Test this by fetching the deployed URL and hashing it.

Payments (x402 on Concordium):
- Official packages, all **`2.32.0`** today: `@x402/core`, `@x402/concordium` (exports `./exact/client`, `./exact/server`, `./exact/facilitator`, constants `CONCORDIUM_TESTNET_CAIP2`, `CONCORDIUM_TESTNET_GRPC`, `getExplorerTxUrl`), `@x402/next` (`withX402`, `paymentProxy`), `@x402/fetch` (client wrapper). Pin exact versions.
- Scheme `exact`: server answers `402` with requirements incl. `extra.feePayer` (the facilitator's sponsor account). The client signs a **V1 sponsored transaction** (sender signature only) and sends it in the `PAYMENT-SIGNATURE` header. Facilitator `/verify` checks 9 rules (amount, payee, sponsor, expiry, signature…), `/settle` co-signs as sponsor, submits, waits for finalization (~10 s). The paying agent pays **zero fees**.
- Price in **CCD atomic units** (`{ amount: "1000000", asset: "CCD" }` = 1 CCD, 6 decimals). Do not use `"$0.01"` price strings: they resolve to the USDR PLT, which a throwaway testnet account will not hold. PLT (EURR/USDR) on testnet needs a manual issuance request, so it is a stretch goal, not the demo path.
- `@x402/core` exposes lifecycle hooks `onBeforeVerify / onAfterVerify / onBeforeSettle / onAfterSettle`. Use them (see "The door" below).
- **Run your own facilitator** inside Herald (`@x402/concordium/exact/facilitator`, sponsor = a throwaway testnet account funded from the faucet). The public third-party facilitator `concordium-facilitator.onrender.com` answered `Not Found` on its API paths today. Keep its URL as an optional fallback in config only.
- Sponsored transactions are protocol 10, need `@concordium/web-sdk` **>= 12** (latest `12.1.0`): `builder.addSponsor(...)`, `Transaction.sponsor(...)`, `Transaction.signAndFinalize(...)`. gRPC client for Node: `ConcordiumGRPCNodeClient` from `@concordium/web-sdk/nodejs` with `credentials.createSsl()` from `@grpc/grpc-js`. That needs the **Node.js runtime**, never Edge.

Identity:
- Every Concordium account is created from an identity issued by an Identity Provider. On testnet the wallet offers a test Identity Provider that issues a mock identity with no documents. So "the agent's owner account exists and is active" already means "an identity-verified person stands behind it". Herald should make that visible: read the owner account's credentials over gRPC (`getAccountInfo` → `accountCredentials[*].value.contents.ipIdentity`) and `getIdentityProviders()` to show **"Vouched for by Identity Provider: <name>"**. That is the human, never their identity.
- Optional ZK attribute gate (stretch): Concordium "Verify and Access" / Web3 ID proofs, verified by the hosted testnet verifier `https://web3id-verifier.testnet.concordium.com/v0/verify`. Only if M0–M6 are green.

Docs to keep open: 
- https://docs.concordium.com/en/mainnet/how-to/integrations/agent-registry.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/agent-card.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/concordium-badge.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/mcp-service.html
- https://docs.concordium.com/en/mainnet/how-to/integrations/x402-integration.html
- https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_concordium.md
- https://docs.concordium.com/en/mainnet/tutorials/protocol-level-sponsored-transactions/index.html
- https://docs.concordium.com/concordium-node-sdk-js/latest/pages/transactions.html
- https://github.com/Concordium/concordium-dapp-examples

If anything above turns out wrong when you run it, trust the live service, write what changed in `docs/DECISIONS.md`, and adapt. Do not invent APIs. If an endpoint you need does not exist, say so in `docs/HANDOFF.md` and pick the nearest documented route.

## 0. Cloud environment (read first)

You run in an Anthropic cloud sandbox with a network allowlist. Before M1, check you can reach these. If any is blocked, tell levithefirst in one line which domains to add under the environment's **Network access → Allowed domains**, and keep working on the parts that do not need them:
`agent-registry-mcp.concordium.com`, `agent-registry-indexer.concordium.com`, `grpc.testnet.concordium.com` (port 20000, gRPC over TLS), `web3id-verifier.testnet.concordium.com`, `docs.concordium.com`, `*.vercel.app`, `ccdexplorer.io`, `testnet.ccdscan.io`.

If gRPC on port 20000 cannot get out of the sandbox even after allowlisting, do not fight it. Every gRPC-dependent check runs as a script that works in two places: inside the Vercel deployment (a protected `/api/admin/selftest` route, behind `HERALD_ADMIN_TOKEN`) and on Grok Bot's box. Unit-test everything else with recorded fixtures under `test/fixtures/`, clearly named `*.recorded.json`.

Testnet keys: by default they do **not** go into this Claude environment. They live in Vercel environment variables (Sensitive) and on Grok Bot's box. Code reads them from env vars only. If levithefirst chooses to put throwaway testnet keys in the Claude environment, still never print them.

## Architecture

One Next.js app on Vercel. No separate backend, no database server to run.

```
Visitor agent (CLI script or server-side "demo runner")
   │  GET /api/door/headline   (header: X-Agent-Badge: <badge>)
   ▼
Herald door (Next.js route handler, Node runtime)
   1. Badge check  ── hosted Agent Registry MCP / REST (check_badge, verify_agent_card, get_agent_wallet)
   │                 + gRPC: owner account credential → Identity Provider name
   │   fail → 403 "Refused" + human reason + receipt (no payment asked)
   2. x402 paywall ── 402 with exact/CCD requirements, feePayer = Herald's facilitator sponsor
   3. Paid retry  ── PAYMENT-SIGNATURE → facilitator /verify
   │                 + Herald hook: payload.sender MUST equal the badge's agentWallet (or owner)
   │                 → /settle (sponsor co-signs, submits, waits for finality)
   4. Admitted    ── resource JSON + receipt {badge, verdict, reasons, txHash, explorer links}
   ▼
Receipts store (Neon Postgres via @neondatabase/serverless, one table, no personal data)
```

Herald itself is also a registered agent with its own badge and card, so "a doorman with a badge checks badges".

### Why the payer binding matters (put this in the README)

A badge string is public. Anyone can copy it. Herald closes that hole by making the payment the proof of possession: the x402 payment transaction is signed by the payer's key, and Herald only settles it if the signer is the `agentWallet` the badge's owner set on-chain (fallback: the badge's `owner_account` when no wallet is set). A stranger waving a stolen badge passes the free check and then fails at payment, before any funds move. Identity, registry and payment are one check, not three features.

### Stack (pin these)

- Next.js `16.x` App Router, TypeScript strict, Tailwind CSS `4.x` (tokens go in `app/globals.css` with `@theme`, not a `tailwind.config.js`), pnpm.
- `@concordium/web-sdk@12.1.0`, `@grpc/grpc-js`, `@x402/core@2.32.0`, `@x402/concordium@2.32.0`, `@x402/next@2.32.0`, `@x402/fetch@2.32.0`, `@modelcontextprotocol/sdk` (client, for the hosted MCP) or plain `fetch` JSON-RPC, `zod`, `@neondatabase/serverless`.
- Tests: `vitest` for units, a `pnpm e2e:testnet` script for the live loop. Lint: `eslint` + `tsc --noEmit`.
- Deploy: Vercel (Node runtime for every `/api` route that touches gRPC or the facilitator; `maxDuration` ≥ 60 s on settle routes). Receipts DB: Neon (Vercel Marketplace integration or a Neon project; env `DATABASE_URL`). If Neon is not wired yet, fall back to an in-memory store **with a visible "not persisted" banner**, never silently.
- CI: GitHub Actions on push: install, typecheck, lint, unit tests, `check:secrets`, `next build`. CI holds no secrets at all; the live e2e is run by hand.

### Repo layout

```
app/
  page.tsx                  # landing (light, vellum)
  door/page.tsx             # live door (dark, hall)
  receipts/page.tsx         # public receipts log
  agents/page.tsx           # "register your agent" guide, rendered from docs/REGISTER.md
  .well-known/agent-card.json/route.ts   # serves public/cards/herald-v<N>.json bytes verbatim
  api/door/[resource]/route.ts           # the door (badge check → x402 → resource)
  api/check/[badge]/route.ts             # free badge check, JSON verdict (no payment)
  api/demo/run/route.ts                  # server-side demo runner: stranger / stolen badge / revoked / badged
  api/facilitator/{verify,settle,supported}/route.ts
  api/receipts/route.ts
  api/health/route.ts                    # MCP healthz + contract_info + gRPC block height + facilitator sponsor balance
lib/
  registry.ts   # MCP/REST client, zod schemas for every response, retries on 429 with Retry-After
  badge.ts      # parse, trust allow-list, full check pipeline → Verdict {admitted:boolean, checks[], reasons[]}
  identity.ts   # owner account → Identity Provider name via gRPC (cached 10 min)
  x402.ts       # resource server config, in-process facilitator, payer-binding hooks
  receipts.ts   # store + explorer links
  config.ts     # env parsing with zod; refuses to boot if NETWORK != testnet
agents/
  visitor.ts    # CLI visitor agent using @x402/fetch + ExactConcordiumScheme client
  herald-mcp.ts # optional: Herald's own door exposed as an MCP tool ("knock")
scripts/
  mcp.ts                 # tiny CLI: call any registry tool with network=testnet
  build-card.ts          # build_agent_card → public/cards/<name>-v<N>.json + sha256
  register-agent.ts      # build_register → sign (if key present) or write payload to out-payloads/
  pin-card.ts            # build_set_agent_uri for a new versioned card
  set-agent-wallet.ts    # set_agent_wallet_canonical_bytes → sign → build_set_agent_wallet
  revoke-agent.ts        # build_revoke (for the "revoked" visitor)
  sign-and-send.ts       # shared: {hex, schema_json} → Update tx to <12802,0> → sign → submit → wait finalized → print tx hash + explorer link
  e2e-testnet.ts         # the four-visitor run, prints a table
  check-secrets.ts
public/brand/            # logo files (placeholders until Grok Bot drops the real ones)
public/cards/            # hosted card bytes, versioned, never edited in place
docs/  README assets, REGISTER.md, GO-LIVE.md, DEMO-SCRIPT.md, ENCODE-COPY.md, X-POST.md, JUDGING.md, DECISIONS.md, TEST.md, HANDOFF.md
```

Every signing script: reads the key from an env var or a file path given in an env var (`HERALD_OWNER_WALLET_EXPORT` = path to a Concordium wallet export JSON, parsed with `parseWallet`), refuses to run unless `CONCORDIUM_NETWORK=testnet`, and when no key is present writes the sign-ready payload to `out-payloads/<name>.json` (gitignored) and exits 0 with the next command to run. It never prints key material.

### Env vars (`.env.example`, names only)

```
CONCORDIUM_NETWORK=testnet
CONCORDIUM_GRPC_HOST=grpc.testnet.concordium.com
CONCORDIUM_GRPC_PORT=20000
REGISTRY_MCP_URL=https://agent-registry-mcp.concordium.com/mcp
REGISTRY_REST_URL=https://agent-registry-mcp.concordium.com
TRUSTED_REGISTRIES=12802,0
HERALD_PUBLIC_URL=                # e.g. https://herald-<hash>.vercel.app until Fluid approves a domain
HERALD_BADGE=                     # Herald's own badge, after registration
HERALD_PAYTO_ADDRESS=             # public address that receives payments
HERALD_PRICE_MICROCCD=1000000
FACILITATOR_SPONSOR_ADDRESS=      # public
FACILITATOR_SPONSOR_WALLET_EXPORT=  # SECRET: Vercel Sensitive env / box file path only
FACILITATOR_FALLBACK_URL=https://concordium-facilitator.onrender.com
VISITOR_BADGED_BADGE=
VISITOR_BADGED_WALLET_EXPORT=     # SECRET
VISITOR_REVOKED_BADGE=
VISITOR_REVOKED_WALLET_EXPORT=    # SECRET
VISITOR_STRANGER_WALLET_EXPORT=   # SECRET, an account with no badge, used for the "stolen badge" case
HERALD_OWNER_WALLET_EXPORT=       # SECRET, signs registry txs (scripts only)
HERALD_ADMIN_TOKEN=               # SECRET, protects /api/admin/*
DATABASE_URL=                     # SECRET
NEXT_PUBLIC_EXPLORER_BASE=https://ccdexplorer.io/testnet
```

Wallet exports may be passed to Vercel as base64 env var values (`*_WALLET_EXPORT_B64`); support both a path and a base64 value. Document this in HANDOFF.

## The door (core loop)

`GET /api/door/headline` protects one small, real resource: "today's headline", a JSON object with a short dated fact Herald serves (keep it static-plus-date, e.g. the latest finalized testnet block height and time pulled live, so it is obviously live data and costs nothing to produce). Name the resource honestly.

Pipeline, in this order, each step written into `Verdict.checks[]` with `pass | fail | skip`, a short human label and the raw evidence (hash, status, tx hash):

1. **Badge present?** Header `X-Agent-Badge` (short or CAIP-19). Also accept `X-Agent-Card: <url>`: fetch the card, read the badge from `capabilities.extensions` (or legacy top-level `concordium`), then continue. Missing → refuse: *"No badge. Nobody has vouched for this agent."*
2. **Trusted registry?** Parse the token address; the contract must be in `TRUSTED_REGISTRIES`. Else refuse: *"Badge is from a registry I don't trust."*
3. **Registered and active?** `check_badge` (REST). `404` → *"No agent with this badge."* `409` / `status_active=false` → *"This agent was revoked by its owner."*
4. **Card untouched?** `checks.hash_matches_on_chain` must be true. Else → *"The agent's card was changed after it was registered."* Also re-fetch and hash the card yourself and show both hashes (trust, but re-check).
5. **Badge well-formed?** `badge_valid=true`. Warnings are shown, not fatal; errors are fatal.
6. **A person stands behind it.** Owner account exists and has at least one credential; show the Identity Provider name. Never show or store anything else about the owner. Unreachable gRPC → `skip` with a visible "couldn't reach the chain for the IdP name", not a pass.
7. **Payment required.** If 1–6 pass and there is no `PAYMENT-SIGNATURE`, answer `402` with the x402 `exact` requirements (CCD, `payTo = HERALD_PAYTO_ADDRESS`, `extra.feePayer = FACILITATOR_SPONSOR_ADDRESS`) and the verdict so far.
8. **Payer is the badge holder.** In `onBeforeSettle` (or right after verify), decode the payload `sender` and require `sender === agentWallet` from `get_agent_wallet` (fallback `owner_account`). Mismatch → abort before settle, `403`: *"This agent paid with a wallet that isn't the one its owner registered. Looks like a borrowed badge."*
9. **Settle.** Facilitator co-signs as sponsor, submits, waits for finalization. Show the tx hash and explorer link; show that the sender's fee was 0 and the sponsor paid.
10. **Admitted.** Return the resource + receipt.

Cache badge checks for 60 s per badge (respect `429 Retry-After`). Every refusal is `403` with JSON `{verdict: "refused", reasons[], checks[], receiptId}` and costs the visitor nothing. Every request, admitted or refused, writes a receipt: `{id, at, badge|null, verdict, reasons[], checks[], txHash|null, explorerUrl|null, idpName|null, resource}`. **No IPs, no owner account in receipts shown publicly** (store owner account only as a SHA-256 hash for counting). These receipts are the record-keeping story for the EU AI Act angle; one paragraph in the README, not a feature.

`GET /api/check/{badge}` runs steps 1–6 only and returns the verdict (free). This is the "drop-in middleware" proof: a developer can call it from any stack.

### Four visitors (the demo)

Real testnet accounts, created by Grok Bot with mock identities:

| Visitor | Setup | Expected |
|---|---|---|
| **Stranger** | no badge header | Refused at step 1, no payment asked |
| **Revoked** | registered, then `build_revoke` | Refused at step 3 |
| **Borrowed badge** | sends the badged agent's badge but pays from the stranger's account | Passes 1–6, refused at step 8, no funds move |
| **Badged** | registered, card pinned, `agentWallet` set to its own account | Pays 1 CCD sponsored, admitted, explorer link |

`agents/visitor.ts --as <stranger|revoked|borrowed|badged> --url <door>` runs any one from the CLI. `POST /api/demo/run {visitor}` runs the same code server-side with keys from Vercel env, so the judges (and levithefirst on a phone) can press a button. Rate-limit the demo runner (e.g. 10 runs/hour/IP, and a daily cap) so it can't drain the testnet accounts; show the remaining balance of the badged visitor and the sponsor on `/door`.

## The site

Brand: follow `docs/BRAND.md`, which you create by copying the tokens below verbatim (source: `HERALD_BRAND.md`, contrast-checked).

- Light ("vellum"), default for `/`, `/receipts`, `/agents`: bg `#F7F3ED`, surface `#FFFFFF`, surface-2 `#F1EBE3`, border `#857C7A`, divider `#E6DFD8`, text `#1A1416`, text-2 `#5C5355`, seal `#9E1C2B`, seal-hover `#B32838`, on-seal text `#F7F3ED`, link/focus `#8A1020`, ok `#1C7A42`, warn `#8B6700`, no `#A8321A`.
- Dark ("hall"), for `/door`: bg `#120E10`, surface `#1C1618`, surface-2 `#261E21`, border `#6F6766`, divider `#322A2C`, text `#F6F1EC`, text-2 `#B3AAA8`, seal `#E1535A`, seal-hover `#E8666C`, on-seal text `#16080A`, link/focus `#FF8A8E`, ok `#5EDB81`, warn `#F0CF4C`, no `#F97C3D`.
- Contrast rules: never dark text on the light seal; never ivory text on the dark seal `#E1535A`; never raw `#9E1C2B` on the dark bg.
- Type: headings, wordmark and the verdict words **ADMITTED / REFUSED** in **Source Serif 4** (fallback Newsreader, Georgia). UI, receipts, code in **IBM Plex Sans** / **IBM Plex Mono** (fallback Inter, system-ui). Via `next/font/google`. Note: `HERALD_BRAND.md`'s sample Tailwind config maps `sans` to the serif by mistake. Use `--font-serif` for the serif and `--font-sans` for Plex.
- Implement tokens as CSS variables on `:root` and `.dark`, then map them in `@theme`.

Logo files (levithefirst supplies the real ones; you create **placeholders with these exact names** and reference only these paths, so the swap is a file drop with no code change):

```
public/brand/herald-icon.svg            # mark only, 1:1
public/brand/herald-icon-dark.svg       # mark for dark bg (seal #E1535A, door #F6F1EC)
public/brand/herald-wordmark.svg        # HERALD wordmark
public/brand/herald-lockup.svg          # icon + wordmark horizontal (light bg)
public/brand/herald-lockup-dark.svg     # same, dark bg
public/brand/favicon.ico                # 16/32/48
public/brand/icon-192.png  icon-512.png apple-touch-icon.png (180)
public/brand/og-image.png               # 1200×630, used for OG/Twitter and as the Encode project image
```

Placeholder mark: a door left ajar (wide left leaf, slim right jamb, narrow vertical gap) with a solid round seal in the gap, flat, two colours. No trumpet, shield, lion, crown, key, padlock or tick. Add `public/brand/README.md` listing each file, its size, and "PLACEHOLDER" until replaced; add `pnpm brand:check` that fails if any file is missing or still contains the string `PLACEHOLDER` in its SVG metadata. Wire `app/icon`, `app/apple-icon`, `metadata.openGraph.images` and the web manifest to these paths.

Pages:
- `/` (light). Hero: wordmark, the pitch line, one first-person paragraph, two buttons: **"Watch the door"** (→ `/door`) and **"Check a badge"** (inline input hitting `/api/check/{badge}`). Then "How it works" in three steps (Badge → Pay → Enter), each naming the Concordium piece it uses (Agent Registry + Verified by Concordium badge; x402 with sponsored fees; receipts on-chain). Then "Put Herald in front of your API" with a 10-line code sample of `/api/check` and of the door. Then "What Herald never sees": the person's name, documents, birthday, country. Footer: levithefirst, repo link (shown only when public), Herald's own badge string + "Verified by Concordium" link to its check URL.
- `/door` (dark, works one-handed on a 412 px wide Pixel 7 screen). Four visitor buttons. For each run, animate the checks top to bottom as they actually resolve (stream them: server-sent events or polling a run id; no fake timers). The verdict in large serif: **ADMITTED** (ok colour) or **REFUSED** (no colour), with the human reason, the tx hash, both explorer links, "fee paid by you: 0 CCD", and "who stands behind this agent: a person verified by <IdP>. Herald never learns who." A small "REPLAY" toggle shows the last real run, clearly labelled.
- `/receipts` (light): table of recent receipts, newest first, explorer links, no personal data.
- `/agents`: register-your-agent guide (from `docs/REGISTER.md`).
- `/.well-known/agent-card.json`: Herald's own card bytes.

Accessibility and quality: semantic HTML, visible focus rings in the link/focus colour, `prefers-reduced-motion` respected, Lighthouse mobile ≥ 90 on performance, accessibility, best practices, SEO for `/` and `/door`. No layout shift on the verdict.

## Milestones and acceptance checks (all inside this one run)

Dates are targets in WAT. Commit at the end of each with a message `M<n>: …`. After each milestone, update `docs/HANDOFF.md` ("Done / Waiting on Grok Bot / Waiting on levithefirst") and `docs/TEST.md`.

**M0, Thu 26 – Fri 27 Nov. Skeleton.** Next.js + Tailwind 4 + tokens + fonts + placeholder brand + `.gitignore` + `.env.example` + `check:secrets` + CI workflow + `lib/config.ts` that refuses non-testnet. LICENSE (MIT, © 2026 levithefirst).
- Accept: `pnpm i && pnpm typecheck && pnpm lint && pnpm test && pnpm build` green in CI. `pnpm check:secrets` green. `/` and `/door` render both themes.

**M1, by Sat 28 Nov. Read-only registry.** `lib/registry.ts` with zod schemas, `scripts/mcp.ts`, `tools/list` drift check, `contract_info` health check, `/api/check/{badge}` running steps 1–6 against live testnet.
- Accept: unit tests on recorded fixtures for every refusal reason; live `pnpm tsx scripts/mcp.ts contract_info` prints `<12802,0>`; `/api/check/JyP9TtQC3HCNrTYR3sc2T` returns a refusal for the card/hash reasons (fixture-backed if offline).

**M2, by Mon 30 Nov. Cards and signing scripts.** `build-card`, `register-agent`, `pin-card`, `set-agent-wallet`, `revoke-agent`, `sign-and-send` (Update tx to the registry contract from `{hex, schema_json}`, wait for finalization, print tx hash and explorer link). `public/cards/` versioning. Card route serves verbatim bytes. `docs/REGISTER.md` with the exact command sequence for: Herald, Badged visitor, Revoked visitor. **STOP-point for Grok Bot:** it creates the testnet accounts and runs these scripts on its box (or you run them if keys are in your env). Do not wait; continue to M3 with fixtures.
- Accept: `sign-and-send` dry-run mode decodes and prints the transaction summary (contract, entrypoint, energy) without a key; a hash of the served card (via `next start` + curl in CI) equals the file hash.

**M3, by Thu 3 Dec. Payments.** In-process facilitator (`/api/facilitator/*`), x402 resource server on `/api/door/[resource]`, payer-binding hook, receipts store (Neon), visitor CLI, `pnpm e2e:testnet` four-visitor run.
- Accept (live testnet, run by you if gRPC is reachable, otherwise by Grok Bot from the box against the preview deployment): Stranger 403 step 1; Revoked 403 step 3; Borrowed 403 step 8 with **no** on-chain transfer; Badged 200 with a finalized sponsored transfer whose sender fee is 0, visible on ccdexplorer.io/testnet. `e2e-testnet` prints a 4-row table with verdicts and tx hash. Save the output (public data only) to `docs/evidence/e2e-<date>.md`.

**M4, by Sat 5 Dec. The site.** `/`, `/door` with streamed checks, `/receipts`, `/agents`, server demo runner with rate limits, health page.
- Accept: all four visitors work from the `/door` buttons on a 412 px viewport (Playwright screenshot in CI at 412×915 and 1440×900, saved as artifacts); Lighthouse ≥ 90; no secret appears in the client bundle (grep `.next/static` for env var values in CI using dummy values).

**M5, by Sat 5 Dec. Docs and copy.**
- `README.md`: the pitch line; first-person "why I built this" (5–8 sentences); a 20-second GIF/screenshot slot (`docs/assets/door.gif`, placeholder); how it works with the architecture diagram; the payer-binding paragraph; which Concordium pieces it uses and exactly where in the code (file links): Agent Registry CIS-8004 + Verified by Concordium badge, ERC-8004/A2A Agent Card, Concordium ID (IdP-backed accounts), x402 `exact` with sponsored transactions; live demo link; Herald's badge; explorer links for each registration and a paid admission; run-it-yourself in 5 commands; limits and what's next; licence; "built by levithefirst".
- `docs/GO-LIVE.md`: mainnet switch (`<10082,0>`/`<10081,0>`, mainnet chain id, real IdPs incl. Nigeria via NIN-accepting providers), sponsor account funding and per-seller limits, PLT stablecoin pricing (EURR/USDR) instead of CCD, distribution as (a) Next/Express/Hono middleware package `@herald/door`, (b) an MCP server that wraps any tool, (c) an A2A gateway; first three real integrations to pursue; abuse model (stolen badges → payer binding; revocation latency → 60 s cache); the Concordium grants path (needs a registered company; milestone tranches); what usage numbers I'll report. No fake traction.
- `docs/DEMO-SCRIPT.md`: ≤ 2:45 shot list with timestamps and first-person voice-over (see "Demo script" below).
- `docs/ENCODE-COPY.md`: Project Name, Project Description (≤ 280 chars), long description (what I built / how it works / Concordium components used / go-live plan / what's next), Challenges & Tracks, links checklist (public repo, video, CCDExplorer link, live demo, presentation). First person.
- `docs/X-POST.md`: one launch post (≤ 280 chars) + an optional 4-post thread, first person, tags @ConcordiumNet and @encodeclub, draft only.
- Accept: a banned-words lint (`pnpm lint:copy`) over README and docs/*.md passes; every claim in README is backed by a link or a file.

**M6, Sun 6 – Tue 8 Dec. Three brutal judging rounds (required, see below).** Each round writes `docs/JUDGING.md#round-n`, then you fix every finding scored "must fix" before starting the next round.

**M7, by Tue 8 Dec, 6:00 PM WAT. Submission-ready.** Clean-clone check: `git clone` into a temp dir, `pnpm i && pnpm build && pnpm test` green; `check:secrets` green on the full git history (`gitleaks detect` over all commits); `brand:check` green (or a clear list of which logo files are still placeholders); `docs/HANDOFF.md` final checklist complete. Then **STOP** and print a short summary for levithefirst: what's live, what's waiting on him (repo visibility, production deploy, video, submission), and the exact links.

If time runs short, cut in this order: ZK attribute gate → CIS-8 external key demo → Herald MCP tool → receipts DB (fall back to labelled in-memory) → Lighthouse polish. **Never cut:** the four visitors, the payer binding, real sponsored payment, explorer links, the card-hash check.

## Stretch (only after M5 is green)

1. **Herald as an MCP tool.** `agents/herald-mcp.ts`: an MCP server with one tool `knock(badge, resource)` so an MCP-speaking agent can come to the door the same way.
2. **CIS-8 linked key.** Bind an Ethereum test key to the Badged visitor (`build_cis8_canonical_bytes` → personal-sign → `build_cis8_register` → `build_set_external_reference`), and let the door accept `X-Agent-Eth: 0x…`, resolving via `agent_by_external_reference`. This shows the brief's "bring the agent you already run on Ethereum".
3. **Attribute gate.** A per-resource toggle "owner must be 18+" via a Verify-and-Access proof the owner gives once, verified by the testnet verifier, stored as a boolean against the badge. No personal data stored.

## Judging criteria mapping (keep this table in `docs/JUDGING.md` and the README)

| Criterion (official order) | Where Herald scores it | Proof a judge can click |
|---|---|---|
| Depth of integration (identity, Agent Registry, payments) | Badge check via hosted MCP + own hash re-check; IdP-backed owner shown; Herald is itself registered; x402 `exact` with own sponsor facilitator; **payer bound to the on-chain agentWallet**; revoke path | `/door`, `/api/check/{badge}`, `lib/badge.ts`, `lib/x402.ts`, explorer links |
| Credible path to production | Drop-in `/api/check` + middleware; `GO-LIVE.md` with mainnet switch, PLT pricing, sponsor economics, abuse model, grants | `docs/GO-LIVE.md` |
| Working end-to-end flow | Four real visitors on testnet from a button; e2e evidence file | `/door`, `docs/evidence/` |
| Usefulness | Any API owner who is being scraped or spammed by anonymous agents; agents that want paid access without API keys | README "Who it's for" |

## Demo script (≤ 3:00, write it into `docs/DEMO-SCRIPT.md`)

- 0:00–0:15. Cold open on `/door`, dark. Voice: "I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to prove a real person stands behind it before it could pay to get in?"
- 0:15–0:40. Stranger knocks → REFUSED, "No badge. Nobody has vouched for this agent." No payment asked.
- 0:40–1:00. Revoked agent → REFUSED, "revoked by its owner". Cut to the revoke tx on CCDExplorer for two seconds.
- 1:00–1:30. Borrowed badge → passes the badge check, then REFUSED at payment, "paid with a wallet that isn't the one its owner registered". Voice: "A badge is public. Paying is the proof you hold it."
- 1:30–2:15. Badged agent → checks tick down (registered, active, card hash matches, vouched for by an Identity Provider), 402, pays 1 CCD, fee 0 for the agent, ADMITTED. Click the tx on CCDExplorer.
- 2:15–2:40. `/` and the 10-line "put Herald in front of your API" snippet; Herald's own badge in the footer.
- 2:40–2:55. Go-live in one breath: mainnet registry, stablecoin pricing, middleware package. "You never see who the person is. You just know someone is accountable."
- Close on the logo lockup and the repo link.

Record at 1920×1080 from a desktop browser (Grok Bot), plus phone-width inserts are optional.

## Three rounds of brutal judging (required before M7)

Run these yourself as three separate passes. Each pass, adopt the stated judge, aim only at **first place among ~20 serious entries**, and be harsh: anything that would make a Concordium engineer or an Encode judge shrug is a finding. Score each official criterion 1–10, list findings as `must fix / should fix / ignore`, with file paths. Then fix all `must fix` items and re-run the affected acceptance checks before the next round.

1. **Round 1: Concordium core engineer.** Is identity the core of the loop or decoration? Any mainnet value in testnet code? Card bytes really match? Payer binding airtight (expiry, replay of an old PAYMENT-SIGNATURE, sender spoofing, wallet unset)? Sponsor abuse limits? Does it use the official registry and the official x402 package correctly? Anything mocked in the judged path?
2. **Round 2: Encode judge with 20 demos to watch.** First 15 seconds of the video and of `/`: is the problem obvious? Does `/door` work on a phone, first try, with no wallet extension? Is the README scannable in 60 s? Are all five submission items present (description, public repo, ≤ 3 min video, CCDExplorer link, go-live plan)? Would this beat last year's winner Proctora, whose identity was the product?
3. **Round 3: skeptical API owner / investor.** Why would I put this in front of my API next month? What does it cost per request? What happens when the registry service is down (fail closed, with a clear message)? Is the go-live plan honest, with no invented users? Copy: any AI-sounding sentence, any banned word, anything not in levithefirst's first-person voice?

Write the final scores and the before/after for each round in `docs/JUDGING.md`. Grok Bot will run its own independent rounds as well; leave a "Grok Bot rounds" section empty for it.

## Handoff file (`docs/HANDOFF.md`)

Keep it current. Sections: Env vars (name, where it lives: Vercel / box / none, secret yes/no); Accounts (public addresses only: Herald owner, Herald payTo, facilitator sponsor, Badged, Revoked, Stranger); Badges and card URLs; Tx hashes with CCDExplorer links (registrations, pin, set-wallet, revoke, first paid admission); Commands Grok Bot must run, in order, with expected output; Placeholder assets still to replace; Submission checklist mapped to Encode fields (Project Name, Project Description, Project Image, Team Members, Challenges & Tracks, Demo video link, Presentation link, Live demo link, public repo, CCDExplorer link, go-live plan); Things that need levithefirst's explicit OK (repo public, production domain, video upload, submission, X post).

