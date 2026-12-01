# Herald: the eight approved fixes (one prompt, do all of it)

You are continuing **Herald** in `levithefirst/herald` (private), branch `ccr-fa6a4ebd-3qac2c`. Read `docs/MASTER_PROMPT.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md` and `AGENTS.md` first. levithefirst approved the eight fixes below on Thu 26 Nov 2026 after three outside audits. Do all eight, in order, committing after each one (`fix(1): …` … `fix(8): …`). You write the code, tests, scripts and docs. Anything that needs a private key, a signed testnet transaction, a Vercel setting or a human goes into `docs/HANDOFF.md` as an exact command for Grok Bot, and you carry on with the next item. Never stop at a fix unless a **STOP** line tells you to.

Deadline: Wed 9 Dec 2026, 23:59 UTC (Thu 10 Dec, 12:59 AM WAT). Treat the demo video and the public repo as already done; don't work on either.

## Non-negotiable rules (same as MASTER_PROMPT, plus three)

1. **Testnet only.** Concordium testnet, network id `ccd:4221332d34e1694168c2a0c0b3fd0f27`. Every key is a throwaway testnet key. No mainnet code path is enabled; mainnet stays a documented switch in `docs/GO-LIVE.md`.
2. **No secrets in git.** Only `.env.example` with names and comments. Keep `.gitignore` covering `.env*` (except `.env.example`), `*.export`, `*.json.key`, `wallet*.json`, `keys/`, plus new `*-eth.json`, `seed*.txt`, `identity-object*.json`, `proof-*.json`. Run `pnpm check:secrets` before every commit and extend it to catch a 12/24-word BIP-39 phrase and a `0x`-prefixed 64-hex Ethereum private key.
3. **Never print a secret.** Not in logs, tests, errors, the UI or chat. Log only public addresses, tx hashes, badges, Ethereum addresses and public keys. Env vars that hold keys are referred to by name only.
4. **Nothing goes public without levithefirst's explicit OK.** Don't make the repo public, don't deploy to production, don't add or change domains, don't touch Deployment Protection or the setting that blocks production builds, don't post, don't submit, don't contact anyone.
5. **Name on any form, licence, footer or copy: `levithefirst`.**
6. **All public copy is first person, human, plain.** Short sentences, concrete nouns. Banned words and patterns: the list in MASTER_PROMPT rule 6. `pnpm lint:copy` must stay green.
7. **No mocks in the judged path.** The live demo hits testnet for real. Replay is allowed only when labelled `REPLAY` on screen; the LLM agent's scripted fallback (Fix 4) only when labelled `SCRIPTED`.
8. **Scope discipline.** One loop, done perfectly. No escrow, invoicing, marketplace, leaderboard, new token, or custom CIS-8004 contract.
9. **New: the box Grok Bot runs scripts from cannot reach gRPC (port 20000).** Every script Grok Bot must run has to work with `CONCORDIUM_SUBMIT_VIA=wallet-proxy` (already in `lib/signing.ts`) and read chain state through the hosted registry MCP/REST or the wallet-proxy, never gRPC. Server code on Vercel may use gRPC (it works there; `/api/admin/selftest` proves it).
10. **New: keep the card URLs alive.** Don't delete, rename or force-push branch `ccr-fa6a4ebd-3qac2c`; the on-chain `agent_uri` of tokens 1523, 1524 and 1525 points at its preview until Fix 6 re-pins them.
11. **New: keep the existing evidence.** Don't delete receipts rows, `docs/evidence/*`, or the tx `bf32ec8e…a989`. Paid admissions are never deleted by code.

## Live facts Grok Bot verified on Thu 26 Nov 2026, 4:30 PM WAT (use these, don't guess)

- **Concordium ID proof works headless with the SDK we already pin.** `@concordium/web-sdk@12.1.0` exports `VerifiablePresentationV1` and `VerificationRequestV1` (ZK proofs, `ConcordiumZKProofV4`). Grok Bot generated a real **account-credential proof "dob ≤ today − 18 years"** for the Badged visitor's own account (`4o35tLLK…2iNn`, credential index 3 of the test identity) from the box, offline, in 0.7 s, 3.1 KB, without revealing the date of birth. Working recipe (copy it into `scripts/id-attest.ts`):
  ```ts
  const hd = ConcordiumHdWallet.fromHex(seedHex, 'Testnet');
  const values = idObject.attributeList.chosenAttributes;            // from the identity object
  const randomness = Object.fromEntries(Object.keys(values).map(k =>
    [k, hd.getAttributeCommitmentRandomness(ipIndex, 0, credIndex, AttributesKeys[k]).toString('hex')]));
  const statement = [{ type: 'AttributeInRange', attributeTag: 'dob', lower: '18000101', upper: yyyymmdd(today minus 18y) }];
  const claims = VerifiablePresentationV1.createAccountClaims('Testnet', CredentialRegistrationId.fromHexString(credId), ipIndex, statement);
  const reqCtx = VerificationRequestV1.createSimpleContext(nonceBytes, connectionId, `badge:${badge}`);   // requested: ['BlockHash']
  const ctx = VerifiablePresentationV1.createContext(reqCtx, [{ label: 'BlockHash', context: BlockHash.fromHexString(latestBlockHash) }]);
  const vp = VerifiablePresentationV1.create({ context: ctx, subjectClaims: [claims] }, [{ type: 'account', issuer: ipIndex, values, randomness }], globalContext);
  ```
  `globalContext` = `GET https://wallet-proxy.testnet.concordium.com/v0/global` → `.value`. `latestBlockHash` = hosted MCP tool `network_status` (`latest_block_hash`). Verification is `VerifiablePresentationV1.verifyWithNode(vp, grpc, 'Testnet')` and needs gRPC, so it runs **on Vercel only**. `createContext` throws unless every requested context label (BlockHash) is filled. Optional on-chain audit anchor: `VerificationRequestV1.createAndAnchor(grpc, {sender, sequenceNumber, signer}, context, claims)` / `verifyAnchor`.
- Test identity attributes available (testnet IdP 0): `countryOfResidence, dob, firstName, idDocExpiresAt, idDocIssuedAt, idDocIssuer, idDocNo, idDocType, lastName, nationalIdNo, nationality, sex, taxIdNo`. All eight Herald accounts come from **one** test identity (seed and identity object live on the box only). Credential indexes: herald-owner 0, herald-payto 1, facilitator-sponsor 2, visitor-badged 3, visitor-revoked 4, visitor-stranger 5, agent-llm 6, publisher-payto 7.
- **CIS-8 external key flow is live.** Testnet CIS-8 External Key Registry `<12801,0>`. Hosted MCP tools `build_cis8_canonical_bytes` → sign → `build_cis8_register` → submit Update tx → read back with `owner_of_key` / `agent_by_external_reference`; link the agent with `build_set_external_reference` (`{contract_address:{index:12801,subindex:0}, kind:'Cis8', key:{namespace, key_type, public_key_hex}}`). Grok Bot called `build_cis8_canonical_bytes` for the new agent account with `external_namespace: "eip155:1"`, `external_key_type: "secp256k1-uncompressed"`, `proof_scheme: "ethereum-personal-sign"`: it returned 243 bytes with prefix `CIS-8/v1/canonical` and the testnet genesis hash. The scheme `ethereum-personal-sign` means EIP-191: sign the raw bytes with `viem`'s `signMessage({ message: { raw } })`. Call `tools/list` first and fail loudly if any of these five tools or their schemas changed.
- **Stablecoin:** EURR (StablR Euro, 6 decimals) exists on testnet as a PLT, but there is **no public faucet**; testnet PLT balances need a manual issuance request to Concordium. `@x402/concordium@2.32.0` already supports PLT prices (`price: { amount, asset: 'EURR' }` or `registerMoneyParser`). So: build the EURR path behind a config switch with tests, keep CCD live, and name the switch in HANDOFF.
- **Measured fee:** a sponsored transfer costs the sponsor about **5.197665 CCD** on testnet (tx `bf32ec8e…a989`, 635 NRG).
- **New throwaway accounts (public addresses):** agent-llm `4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ`, publisher-payto `4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6` (both funded from the faucet). Throwaway Ethereum key for the agent: address `0x45108612cde210a3f6af973a2b9bc0200ea003fb`, uncompressed public key starts `047ac6f9c06a…` (full value in `docs/HANDOFF.md` after Grok Bot runs the link; the private key stays on the box).
- **Receipts:** the 20 badge-less refusals Tester's flood added today were removed from Neon; paid admissions and one row per demo visitor are kept. Table: `herald_receipts`.
- **Stable URL (live):** `https://useherald.vercel.app` is a project domain assigned to Git branch `ccr-fa6a4ebd-3qac2c`, so it serves the branch preview (not a production deploy). It returns 200 for `/`, `/door`, `/.well-known/agent-card.json` and `/api/health`, and serves the same card bytes as the old preview alias. Never use any `levithefirst.xyz` address for Herald. Build Fix 6 against an env var; the re-pin happens after you finish.
- **LLM provider: Mistral, called directly.** Use `@ai-sdk/mistral` with `MISTRAL_API_KEY` (server-side env only, Sensitive on Vercel; never sent to the client). Do not use the Vercel AI Gateway anywhere (no gateway provider, no `AI_GATEWAY_*` env, no OIDC gateway auth).

## Fix 1: a real Concordium ID zero-knowledge proof at door step 6

Goal: step 6 stops meaning "this account has an IdP name" and starts meaning "the badge owner proved with Concordium ID that they are over 18, without showing their birthday, and that proof is bound to this badge".

Build:
- `lib/idproof.ts`: build the presentation request (statement `dob ≤ today − 18y`, given context `Nonce`, `ConnectionID = herald`, `ResourceID = badge:<short badge>`, requested `BlockHash`), verify a presentation with `verifyWithNode`, and **bind** it: the proof's account credential (`credRegId` from the claim id DID) must be a credential of the badge's `on_chain.owner_account` (read `getAccountInfo(owner).accountCredentials` and compare the cred id), the `ResourceID` must equal this badge, the nonce must be one Herald issued in the last 10 minutes and not used before, and the `BlockHash` must be a finalized block no older than 1 hour.
- `POST /api/id/challenge {badge}` → `{nonce, request}` (nonce stored in Neon, 10-minute TTL, single use). `POST /api/id/attest {badge, presentation}` → verifies, then stores an attestation row `herald_id_attestations(badge, owner_account, statement, verified_at, block_hash, presentation_json, anchor_tx?)`, valid 30 days. No personal data is stored; the presentation reveals nothing but the statement.
- Door step 6 (`lib/identity.ts`, `lib/door.ts`): pass only if a valid, unexpired attestation exists for this badge **and** its `owner_account` still equals the current on-chain owner. Evidence shown on `/door` and in the check JSON: "Owner proved 18+ with Concordium ID (zero-knowledge, birthday not shown)", verified time, block hash, and a link `GET /api/id/attestation/{badge}` that returns the stored presentation and **re-verifies it live** (`reverified: true|false`). Keep the IdP name as a secondary line. Missing attestation → refuse at step 6 with "Nobody has proved a real person stands behind this badge yet" and a link to how to attest.
- Optional, do it if the rest is green: anchor each verification request on chain with `VerificationRequestV1.createAndAnchor` using the facilitator sponsor key, and show the anchor tx on CCDExplorer next to step 6.
- `scripts/id-attest.ts` (`pnpm id:attest`), run by Grok Bot on the box: args `--role <name> --cred-index <n> --badge <badge> --base <url>`; env `HERALD_ID_SEED_FILE`, `HERALD_ID_OBJECT_FILE`, `HERALD_ID_IP_INDEX` (default 0). It fetches the challenge, builds the proof locally with the recipe above, posts it, prints only `attested badge=… owner=… block=… reverified=true`. No gRPC.
- The revoked visitor should still be refused at step 3; the stranger at step 1. The borrowed badge passes step 6 (the owner did attest) and still fails at step 8; that's the point: proof of a person plus proof of possession.
- Tests: unit tests for request building, binding failures (wrong badge in ResourceID, reused nonce, stale block, cred not on owner account, expired attestation), and a recorded real presentation fixture for the parser (public data only; it reveals nothing). Copy update: README, `/`, `/door`, ENCODE-COPY and GO-LIVE say "proved 18+ with Concordium ID" instead of "an IdP vouched".

Accept: `curl $BASE/api/check/JyP9YVUwEXJHHMVD1FZNJ` shows step 6 with `proof: "dob<=…", reverified: true` after Grok Bot runs `pnpm id:attest`; before that it refuses at step 6 with the message above; `pnpm test` covers every binding failure.

## Fix 2: a real API behind the door (pay-per-crawl)

Goal: a judge watches an AI crawler with a badge pay per article and an anonymous scraper get refused, on a real content API, not a demo headline.

Build:
- `packages/door/` (`@herald/door`, workspace package, not published): framework-agnostic `heraldDoor(options)` returning a Next.js route wrapper and an Express-style middleware. Options: `price`, `payTo`, `mode: 'enforce' | 'log-only'`, `freeTier` (see Fix 3), `trustedRegistries`, `onDecision`. The Herald app uses this package itself, so the snippet in the README is the code that runs.
- `GET /api/crawl` (index) and `GET /api/crawl/[slug]`: a small publisher API serving **real full-text articles** stored in `content/articles/*.md`: five posts written in levithefirst's first-person voice about building Herald (dev log: the payer binding, the fee measurement, the ID proof, what broke on gRPC, why a fast lane). Headers, title, word count, canonical URL. The publisher's payTo is the new **publisher-payto** account (`HERALD_PUBLISHER_PAYTO_ADDRESS`), not Herald's, so the explorer shows money reaching a separate seller.
- `/crawl` page: "The Herald Dispatch, a tiny publisher that charges AI crawlers per article." Shows the article list, the price, today's admitted/refused counts for this publisher, and the curl lines for a badged crawler and an anonymous scraper.
- Keep `/api/door/headline` working (old links and evidence point at it) but make the demo and README use `/api/crawl/[slug]`.
- Demo visitors on `/door` now knock on `/api/crawl/payer-binding`. Rename the visitor labels to "Badged crawler", "Revoked crawler", "Borrowed badge", "Anonymous scraper".
- `pnpm e2e:testnet $BASE/api/crawl/payer-binding` must give the same four outcomes as before.

Accept: an anonymous `curl $BASE/api/crawl/payer-binding` gets the free-tier/teaser response or refusal per Fix 3 with JSON; the badged e2e row is admitted with a tx paying publisher-payto; the README middleware snippet compiles in CI (`tsc` over `packages/door/examples`).

## Fix 3: reframe as a fast lane, plus log-only mode

Goal: answer the chicken-and-egg objection. Herald is not a wall. Badged agents skip API-key sign-up and pay per call; everyone else keeps today's free tier.

Build:
- `freeTier` in `@herald/door`: unbadged requests get N free requests per IP per hour (default 3 on `/api/crawl`) returning a teaser (title + first paragraph, `X-Herald-Lane: free`), then `429` with a JSON body explaining the fast lane. Badged agents get the full article after paying (`X-Herald-Lane: fast`). Badge present but failing a check (revoked, card swapped, no ID proof, wrong payer) is refused `403` with the failing step: a bad badge is worse than none.
- `mode: 'log-only'`: never blocks; runs the free checks on any badge it sees and records decisions; `GET /api/crawl/report` (and a section on `/crawl`) shows "X% of agent traffic this week carried a valid badge", counts by verdict. This is how an API owner installs Herald before blocking anyone. Toggle via `HERALD_DOOR_MODE`.
- Copy: `/` hero and README lead with one buyer sentence: "Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier." Add one "fast lane, not a wall" line on `/door`. GO-LIVE names three target segments (indie and news publishers, paid data/API sellers already on x402, metered MCP tool servers) and claims none of them as partners.

Accept: unit tests for free-tier counting, 429 body, log-only never blocking, report math; README section "Install it in log-only mode first" with the exact snippet.

## Fix 4: a real LLM agent with a CIS-8-linked Ethereum address, and a Herald MCP server

Goal: "take an agent you already run, linked to the address it already uses elsewhere" and "plug into the framework you already use", shown live.

Build:
- **Hosted MCP server** at `/api/mcp` (streamable HTTP, `@modelcontextprotocol/sdk` or `mcp-handler`), no keys held: tools `herald_check_badge {badge}`, `herald_quote {url}` (returns the parsed 402 requirements: price, asset, payTo, feePayer, expiry), `herald_submit {url, badge, payment_signature}` (forwards to the door and returns the admitted body or the refusal), `herald_receipts {limit}`. JSON schemas, rate-limited, CORS as `/api/check`.
- **Local MCP door** `agents/mcp-door.ts` (stdio, `pnpm mcp:door`): holds the agent's own wallet export from `HERALD_AGENT_WALLET_EXPORT` (path) locally and exposes `knock_and_pay {url, max_price}` (gets the 402, refuses to pay above `max_price`, signs the sponsored x402 payment with `@x402/concordium`, retries with the header, returns the content and the explorer link) and `whoami` (badge, agentWallet, linked Ethereum address). README: the one config line to add it to Claude Desktop / Cursor / any MCP client.
- **The LLM agent** `agents/llm-crawler.ts` (`pnpm agent:llm`), Vercel AI SDK `generateText` with tools and the `@ai-sdk/mistral` provider (`MISTRAL_API_KEY`, model from `MISTRAL_MODEL`, default `mistral-small-latest`). Task: "Research how Herald's payer binding works. You have a budget of N CCD." It reads `/api/crawl`, gets a 402, **decides** whether the price fits its budget, pays through the MCP door tools, reads the article and writes a 3-sentence summary with the explorer link. On Vercel it runs as `POST /api/demo/llm` (wallet from `AGENT_LLM_WALLET_EXPORT_B64`, same per-IP and daily caps as the demo runner), streamed to a fifth `/door` button "Real AI agent" that shows the model's tool calls. **Degrade gracefully:** if `MISTRAL_API_KEY` is missing, or Mistral returns an error, rate limit or timeout, never crash the page, the route (return JSON with a clear message and a non-500 status) or the other four visitors. Show a clear line ("Live AI agent is offline: <reason>. Showing the scripted run.") and run a **scripted fallback**: the same tool sequence (read index → get 402 → budget check → pay through the MCP door → read article) with fixed agent reasoning text, still doing the real testnet knock and payment. The scripted run is labelled `SCRIPTED` on screen and in the receipt `source` (`demo:llm-scripted`), so nothing pretends to be the model. Test both paths.
- **CIS-8 link:** `scripts/cis8-link.ts` (`pnpm cis8:link`), run by Grok Bot: reads `HERALD_AGENT_ETH_KEY_FILE` (JSON with `privateKeyHex`, `publicKeyUncompressedHex`, `address`) and the agent-llm export; calls `build_cis8_canonical_bytes` (`external_namespace` and `external_key_namespace` `eip155:1`, `secp256k1-uncompressed`, `ethereum-personal-sign`), signs with viem `signMessage({message:{raw}})`, calls `build_cis8_register` with `metadata: [{key:'label', value:'Herald demo crawler'}]`, submits the Update via `lib/signing.ts` (wallet-proxy mode works), polls `owner_of_key` until active, prints `cis8 linked 0x… → <account> tx …`. Then `scripts/set-external-reference.ts` (`pnpm set-external-reference -- --token <id>`) links the agent's CIS-8004 token to that key with `build_set_external_reference`.
- New door step between 5 and 6, "Linked key": when the badge has an external reference of kind `Cis8`, resolve it with `owner_of_key`, require the registration to be active and its Concordium account to equal the badge's owner or agentWallet, and show "Also runs as 0x4510…03fb on Ethereum (CIS-8, signature-checked on chain)". Badges without a link show the step as "not linked" (pass, informational). Renumber the steps everywhere (UI, README, tests, ENCODE-COPY).
- Card: `public/cards/agent-llm-v1.json` (A2A + ERC-8004 shape like the others), `agentWallet` = agent-llm account, card lists the MCP door and the Ethereum address.

Accept: `npx @modelcontextprotocol/inspector` lists the four hosted tools; `pnpm agent:llm` against `$BASE` pays once and prints a summary and a tx link; `/door` "Real AI agent" shows the tool calls and the Linked-key step after Grok Bot runs the link scripts; tests cover the Linked-key step pass/fail (account mismatch, revoked registration).

## Fix 5: an honest price, stablecoin-ready, and a pay-once access token

Goal: no judge clicks the explorer and sees 1 CCD in, 5.2 CCD out.

Build:
- Price model: one payment buys a **15-minute access pass for up to 50 requests** on that resource family. Default price `HERALD_PRICE_MICROCCD=7000000` (7 CCD, above the 5.197665 CCD sponsored fee, about 0.14 CCD per article at full use). A startup guard refuses to boot the paid door if price < `HERALD_FEE_FLOOR_MICROCCD` (default 5200000) × 1.2, with a clear error. Show the number next to every explorer link: "Paid 7 CCD; the fee Herald sponsored was 5.20 CCD; this pass covers 50 articles."
- Access token: after settle, return `X-Herald-Pass` (a signed, short-lived JWT-like token, HMAC with `HERALD_PASS_SECRET`, claims: badge, agentWallet, resource scope, exp, remaining calls tracked in Neon). Requests with a valid pass skip payment and take ~100 ms; the door shows "pass reused, no new payment". A pass is bound to the badge and re-checks steps 1 to 6 (cached 60 s) on every use, so revoking the badge kills the pass within a minute.
- Stablecoin: `HERALD_PRICE_ASSET=CCD|EURR|USDR` and `HERALD_PRICE_ATOMIC`; EURR/USDR use the `@x402/concordium` PLT path (decimals read from chain). Unit-test the 402 for EURR. CCD stays live until Concordium issues test EURR to a Herald account; GO-LIVE explains this in one paragraph.
- Update GO-LIVE cost table, README, ENCODE-COPY, DEMO-SCRIPT and `/door` copy with the new price and the pass.

Accept: e2e badged run pays 7 CCD once, then a second request with the pass is admitted with no new tx; tests for the price guard, pass expiry, pass after revoke, pass scope.

## Fix 6: agent cards on a stable URL, ready to re-pin

Build:
- `HERALD_CARDS_BASE_URL` (default `HERALD_PUBLIC_URL`) used by `build-card`, the card route, `/.well-known/agent-card.json` and the `/agents` page. Cards are served byte-for-byte from `public/cards/` on any host.
- `scripts/repin-all.ts` (`pnpm repin:all -- --base <url>`): for each of herald, visitor-badged, visitor-revoked (skip revoked if the contract refuses updates for revoked tokens; check with `is_active` and record), agent-llm: build the new card version (`*-v3.json`, agent-llm `v1` on the new base), verify the served bytes hash (`scripts/verify-served-cards.ts`), then `build_set_agent_uri` + submit with metadata hash; print each tx; finish with `check_badge … badge_valid=true, issues=0` per badge. Dry-run by default, `--send` to submit. Wallet-proxy mode.
- Keep old card files and routes alive so nothing breaks before the re-pin.

Accept: `pnpm repin:all -- --base https://useherald.vercel.app` dry-run prints four planned updates with the right hashes against a local `next start`.

**STOP rule for Fix 6:** don't change Vercel settings or re-pin. The domain `useherald.vercel.app` already exists; Grok Bot re-pins after you finish (HANDOFF step 8).

## Fix 7: stop receipt-log flooding

Build:
- Per-IP rate limit on `/api/door/*`, `/api/crawl/*`, `/api/mcp` and `/api/id/*` that survives cold starts (Neon-backed fixed window, or Upstash if already configured; no new paid service without HANDOFF approval), with `429` JSON and `Retry-After`.
- Don't persist badge-less refusals as receipt rows; count them in an aggregate `herald_counters(day, lane, verdict, n)` table instead. Badged refusals and every admission are still written.
- Replay lookup per visitor: `/api/demo/last?visitor=badged` uses `where source = $1 order by at desc limit 1`, so floods can't evict it; pin the first paid admission (`bf32ec8e…a989`) as the badged replay fallback.
- `/receipts` paginates (cursor) instead of "last 100".

Accept: test that 50 badge-less requests write 0 receipt rows and bump the counter; replay for each visitor still resolves after a simulated flood.

## Fix 8: front door, bring-your-own badge, copy and Tester's bugs

- `/` opens on the live door: the four (now five) visitors with the last real run auto-replaying (labelled `REPLAY`) and a live counter "N agents admitted, M refused, last knock X min ago" from receipts + counters. The pitch line and the badge checker move below.
- `/door` "Bring your own badge": paste a badge (short or CAIP-19) → run steps 1 to 6 live → show the real `402` the door returns (price, asset, payTo, feePayer, pass terms) and the curl/MCP line to pay it with your own wallet. Never signs anything for the user.
- ENCODE-COPY: fix the broken numbered list (step 5 orphaned after the "It's live on testnet" paragraph) and update steps for Fixes 1 to 5; keep the description ≤ 280 characters.
- `/receipts` on 390 px: stacked cards instead of the sideways table.
- JSON errors on every `/api/*` path: catch-all `app/api/[...rest]/route.ts` returning `{error, message}` 404, and JSON 400 for malformed ids.
- Tester's bugs: **B-2** `/api/check/[...badge]` catch-all (and `?badge=`) so an unencoded CAIP-19 badge works; **B-3** step-1 evidence source says `URL path` / `query` / `X-Agent-Badge header` correctly; **B-4** `/door` copy: only the badged visitor pays; Borrowed reads "Signing a sponsored payment from its own wallet (not the badge owner's)"; **B-5** rename "0. Accounts (Grok Bot)" to "0. Accounts" on `/agents` and in REGISTER.md; **B-6** empty submit on the badge checker shows "Paste a badge first"; **B-7** `/api/check/` and odd paths return JSON, not a redirect or HTML. Also label balances "testnet CCD" and link refusals to the revoke tx / registry entry.

Accept: Playwright smoke (`pnpm test:smoke`, runs against `next start` in CI with fixtures and against `$BASE` by hand) covers `/` counter, BYO badge 402, receipts at 390 px with no horizontal scroll, JSON 404s, B-2 to B-7.

## Finish

1. `pnpm install && pnpm typecheck && pnpm lint && pnpm test && pnpm lint:copy && pnpm check:secrets && pnpm build` green on a clean clone. Full-history secret scan green.
2. Re-run the three judging rounds from MASTER_PROMPT and append before/after to `docs/JUDGING.md`.
3. Push to `ccr-fa6a4ebd-3qac2c` (preview only).
4. Update `docs/HANDOFF.md` as below.

## HANDOFF update (write this section into `docs/HANDOFF.md`, filled in)

Title it **"After FIX_PROMPT: commands Grok Bot runs, in order"**. Every command runs on the box from the repo root with `CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy BASE=https://herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app` and secrets read from `/workspace/herald-secrets` by path. Give the expected output for each.

1. Vercel env vars (Preview scope only): `HERALD_PUBLISHER_PAYTO_ADDRESS=4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6`, `HERALD_PRICE_MICROCCD=7000000`, `HERALD_FEE_FLOOR_MICROCCD=5200000`, `HERALD_PRICE_ASSET=CCD`, `HERALD_PASS_SECRET` (Sensitive, random 32 bytes), `HERALD_DOOR_MODE=enforce`, `AGENT_LLM_WALLET_EXPORT_B64` (Sensitive, from `agent-llm.export.b64`), `MISTRAL_API_KEY` (Sensitive, only if levithefirst provides one; without it the button runs the labelled scripted fallback), `MISTRAL_MODEL`, `HERALD_CARDS_BASE_URL` (leave unset until Fix 6 is approved), plus any other new name you added. Redeploy the branch preview.
2. Register the agent: `pnpm build-card -- --name agent-llm …` then `pnpm register-agent …` with `--owner-export /workspace/herald-secrets/agent-llm.export`, then `pnpm pin-card`, then `pnpm set-agent-wallet` (wallet = agent-llm account). Expected: `FINALIZED tx …`, a token id, a badge, `badge_valid=true, issues=0`. Then set `AGENT_LLM_BADGE` in Vercel.
3. CIS-8 link: `HERALD_AGENT_ETH_KEY_FILE=/workspace/herald-secrets/agent-llm-eth.json pnpm cis8:link -- --export /workspace/herald-secrets/agent-llm.export` then `pnpm set-external-reference -- --token <agent-llm token id> --export /workspace/herald-secrets/agent-llm.export`. Expected: `cis8 linked 0x45108612cde210a3f6af973a2b9bc0200ea003fb → 4exgFq6k… tx …`, then `FINALIZED`.
4. ID proofs: `HERALD_ID_SEED_FILE=/workspace/herald-secrets/seed-phrase.txt HERALD_ID_OBJECT_FILE=/workspace/herald-secrets/identity-object.json pnpm id:attest -- --base $BASE --badge JyP9YVUwEXJHHMVD1FZNJ --cred-index 3`, same for Herald's own badge `JyP9YWaRAYoD7Uj4rKAsi` (owner cred index 0) and the agent-llm badge (cred index 6). Don't attest the revoked badge. Expected: `attested … reverified=true` each.
5. `curl $BASE/api/check/JyP9YVUwEXJHHMVD1FZNJ` → step 6 proof with `reverified: true`.
6. `pnpm e2e:testnet $BASE/api/crawl/payer-binding` → four rows as expected, badged pays 7 CCD to publisher-payto, then a pass reuse with no new tx. Commit `docs/evidence/e2e-<date>.md`.
7. `pnpm agent:llm -- --base $BASE` (or press "Real AI agent" on `/door`) → a summary and a tx link. Commit the evidence.
8. Stable URL (domain already added): set `HERALD_CARDS_BASE_URL=https://useherald.vercel.app` and `HERALD_PUBLIC_URL` to the same (Preview scope), redeploy the branch, then `pnpm repin:all -- --base https://useherald.vercel.app --send`. Expected: four `FINALIZED` lines and `badge_valid=true, issues=0` for each live badge. Update the Badges table.
9. Lighthouse mobile on `/`, `/door`, `/crawl`; paste into `docs/TEST.md`.
10. Fill the Accounts, Badges and Tx tables with every new address and hash.

Keep the "Things that need levithefirst's explicit OK" list current: repo public, any production deploy, video upload, Encode submission, X post.
