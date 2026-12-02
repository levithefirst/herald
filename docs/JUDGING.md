# Judging

Three rounds run by me before submission, each from one judge's point of view, aimed only at first place among about 20 serious entries. Scores are 1 to 10 per official criterion. Findings are `must fix`, `should fix` or `ignore`. Every `must fix` was fixed and its checks re-run before the next round.

Claude Code's three rounds ran before the testnet run. Their state line, kept as it was: everything builds, 68 tests pass, CI green, the free badge check runs live against testnet. The live paid loop is wired and tested with the official x402 client and facilitator, but has not run on testnet yet because the testnet accounts don't exist yet (waiting on Grok Bot). That caps "working end-to-end" in every round below.

## Criteria map

| Criterion (official order) | Where Herald scores it | Proof a judge can click |
|---|---|---|
| Depth of integration (identity, Agent Registry, payments) | Badge check via hosted MCP + own hash re-check; IdP-backed owner shown; Herald is itself registered; x402 `exact` with own sponsor facilitator; payer bound to the on-chain agentWallet; revoke path | `/door`, `/api/check/{badge}`, `lib/badge.ts`, `lib/x402.ts`, explorer links |
| Credible path to production | Drop-in `/api/check` + middleware; `GO-LIVE.md` with mainnet switch, PLT pricing, sponsor economics, abuse model, grants | `docs/GO-LIVE.md` |
| Working end-to-end flow | Four real visitors on testnet from a button; e2e evidence file | `/door`, `docs/evidence/` |
| Usefulness | Any API owner being scraped or spammed by anonymous agents; agents that want paid access without API keys | README "Who it's for" |

## Round 1: Concordium core engineer

Questions asked: is identity the core of the loop or decoration? Any mainnet value in testnet code? Do the card bytes really match? Is the payer binding airtight? Sponsor abuse limits? Official registry and x402 packages used correctly? Anything mocked in the judged path?

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 7 | 8 |
| Credible path to production | 7 | 7 |
| Working end-to-end flow | 4 | 4 |
| Usefulness | 6 | 6 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| 1.1 | If gRPC is down, step 6 is a `skip` and the door still asked for payment. Identity was effectively optional on the paid path, which makes it look like decoration. | must fix | The paid door now refuses unless step 6 passes ("I couldn't confirm a person stands behind this agent right now…"). `/api/check` still reports the skip. Test added (`test/door.test.ts`). `lib/door.ts`, `docs/DECISIONS.md` #9. |
| 1.2 | The brief says to read `contract_info` at build time; only `/api/health` did. | must fix | `prebuild` runs `scripts/check-registry.ts`: a registry outside `TRUSTED_REGISTRIES` fails the build, a network error only warns. |
| 1.3 | No mainnet values in testnet code. `grep 10082\|10081\|9dd9ca4d lib app scripts agents components` finds nothing. Mainnet appears only in `docs/GO-LIVE.md`. | ignore (pass) | |
| 1.4 | Card bytes: CI serves a real card through `/cards/*` and `/.well-known/agent-card.json` and the hash matches the file. Herald's own card isn't registered yet. | should fix | Waiting on accounts. `scripts/pin-card.ts` refuses to pin unless the deployed bytes hash to the file. |
| 1.5 | Payer binding: checked on the claimed sender, on the facilitator-verified payer, and in `onBeforeSettle`. Spoofed sender caught by the facilitator's signature check (`test/x402-integration.test.ts`). Replay blocked by nonce plus a seen-header set. Expiry ≤ 300 s. Unset wallet falls back to owner. | ignore (pass) | |
| 1.6 | The seen-header set is per serverless instance, so two instances could both verify the same header. | ignore | The chain nonce makes the second submission fail; nobody gets in twice. Documented in DECISIONS #15. |
| 1.7 | Sponsor abuse: demo runner capped per IP and per day; facilitator endpoints only sponsor payments to Herald's payTo; settle endpoint needs the admin token. | ignore (pass) | |
| 1.8 | `@x402/next` is installed but `withX402` isn't used; the door drives `x402ResourceServer` directly. | ignore | `withX402` takes static route config; the binding needs per-request context (the badge's wallet). Uses the same core server, hooks and HTTP header encoders. |
| 1.9 | Nothing mocked in the judged path: real registry, real chain, real facilitator. REPLAY is labelled on screen. | ignore (pass) | |

## Round 2: Encode judge with 20 demos to watch

Questions asked: is the problem obvious in the first 15 seconds of the video and of `/`? Does `/door` work on a phone, first try, no wallet extension? README scannable in 60 s? All five submission items present? Would it beat last year's winner Proctora, whose identity was the product?

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 8 | 8 |
| Credible path to production | 7 | 7 |
| Working end-to-end flow | 4 | 5 |
| Usefulness | 6 | 7 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| 2.1 | On a deployment without the demo accounts, three of four buttons say "Not set up yet" with no explanation. A judge would think it's broken. | must fix | A plain banner on `/door` explains it, and clicking an unconfigured visitor gives a sentence, not env var names. |
| 2.2 | README said Herald "is" a registered agent. Not true until the accounts exist. | must fix | Reworded to "registers itself… pending", with a link to the scripts. |
| 2.3 | On a phone the hero showed the HERALD wordmark twice (header and hero), pushing the pitch below the fold. | must fix | Hero wordmark hidden below `sm`; the pitch is the first thing under the header. |
| 2.4 | Five submission items: description and go-live plan done; public repo, video and CCDExplorer link waiting on humans. | should fix | Tracked in `docs/HANDOFF.md` and `docs/ENCODE-COPY.md`. |
| 2.5 | Against Proctora: there, identity was the product. Here identity is one step in a loop, but the loop is the product: a copied badge can't pay. The demo has to show the borrowed-badge refusal clearly. | should fix | Demo script gives it 30 seconds and its own line: "A badge is public. Paying is the proof you hold it." |
| 2.6 | The paid loop hasn't run on testnet yet. Without it, "working end-to-end" can't go above 5. | must fix (blocked) | Not fixable from here: needs Grok Bot's accounts. Everything else is ready; `pnpm e2e:testnet` writes the evidence file. |

## Round 3: skeptical API owner / investor

Questions asked: why would I put this in front of my API next month? What does a request cost? What happens when the registry is down? Is the go-live plan honest, no invented users? Any AI-sounding copy?

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 8 | 8 |
| Credible path to production | 6 | 7 |
| Working end-to-end flow | 5 | 5 |
| Usefulness | 6 | 7 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| 3.1 | Nowhere says what a request costs or how slow a paid one is. About 10 s of finality per paid request rules out chatty APIs, and an API owner will notice. | must fix | README "What it costs, and how fast" table. GO-LIVE adds the access-token plan for chatty APIs. |
| 3.2 | GO-LIVE claimed the sponsored fee was "a fraction of a cent" without a source. | must fix | Replaced with "the door records the sponsor's cost of every settlement; I'll publish the measured average." |
| 3.3 | Registry down: door refuses with "I couldn't reach the Agent Registry, so I'm keeping the door shut." Chain down: refuses at step 6. | ignore (pass) | |
| 3.4 | Go-live plan names no users and says so. The Nigeria NIN point is stated as something to confirm, not a fact. | ignore (pass) | |
| 3.5 | Copy pass: banned-words lint green on README and docs; landing, README intro, demo voice-over, Encode answers and X post all first person. | ignore (pass) | |
| 3.6 | "Why would I install this next month?" The middleware package doesn't exist yet; today it's a `fetch` to `/api/check`. | should fix | After submission. `docs/GO-LIVE.md` §5. |

## Final scores (after round 3)

| Criterion | Score |
|---|---|
| Depth of integration | 8 |
| Credible path to production | 7 |
| Working end-to-end flow | 5 (goes to 8 or 9 once the e2e run is in `docs/evidence/`) |
| Usefulness | 7 |

## Grok Bot rounds

Run by Grok Bot on Thu 26 Nov 2026 against the live branch preview (its old Vercel alias; now https://useherald.vercel.app) and the branch, after the testnet run. State going in: six funded testnet accounts, Herald and both demo agents registered and pinned, the revoked agent revoked, `pnpm e2e:testnet` 4 of 4 as expected with a sponsored paid admission ([bf32ec8e…](https://ccdexplorer.io/testnet/transaction/bf32ec8e33fbf66b210673a57ac92266e31f75a92754bce77adac93a6713a989)), `/api/admin/selftest` ok, receipts persisted in Neon, 68 tests green. Aimed only at first place.

### Round G1: Concordium core engineer

Questions asked: does the live chain agree with the code? Is "a real person stands behind it" a fact or a slogan? What breaks if the URLs move? Did the operator box need anything off-protocol?

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 8 | 9 |
| Credible path to production | 7 | 7 |
| Working end-to-end flow | 8 | 8 |
| Usefulness | 7 | 7 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| G1.1 | Live chain matches the code. Card hashes were re-computed by Herald, the registry and the chain, and all three agree (`verify-served-cards`: 7 of 7). The revoked agent shows `Revoked`, and the badged visitor's IdP is read over gRPC inside Vercel. | ignore (pass) | |
| G1.2 | "Accountable person" was asserted, never explained. Every Concordium account is IdP-backed, so step 6 alone looks like it always passes. The real reason it matters (identity encrypted to anonymity revokers, which can be opened under a lawful order) wasn't written anywhere. | must fix | README "Record keeping" now explains anonymity revocation, and what Herald does and doesn't see. |
| G1.3 | The operator box can't reach gRPC on port 20000, so the signing scripts and the visitor CLI failed there. | must fix | `CONCORDIUM_SUBMIT_VIA=wallet-proxy`: nonce, submit and status go through the testnet wallet-proxy REST API, with signing unchanged (`lib/signing.ts`, `lib/visitor.ts`). The default path is still gRPC, and the deployment uses gRPC. |
| G1.4 | All three `agent_uri`s point at the branch preview alias. Deleting or renaming the branch breaks step 4 for every badge. | should fix | Warned in `docs/HANDOFF.md` ("Keep the card URLs alive"). Moving to a stable domain is a re-pin per agent and needs levithefirst's OK for a domain. |

### Round G2: Encode judge with 20 demos to watch

Questions asked: does the repo, as a judge opens it, prove the thing works without running anything? Are all five submission items there? Would I believe it over a polished video-only entry?

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 9 | 9 |
| Credible path to production | 7 | 7 |
| Working end-to-end flow | 7 | 9 |
| Usefulness | 7 | 7 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| G2.1 | README "Live" still said demo, badge and explorer links were "pending", and that Herald's registration was pending. A judge reads that as "doesn't work". | must fix | Live demo link, Herald's badge with a free-check link, the CCDExplorer paid-admission link and the evidence file are in the README. The registration line is now past tense. |
| G2.2 | `docs/ENCODE-COPY.md` links checklist had no CCDExplorer or live-demo link, and the long description never said it runs live. | must fix | Both links filled in, plus one plain sentence on what the live run shows. |
| G2.3 | Pressing all four `/door` buttons on the live preview streams every check. Badged pays and is admitted in about 15 s with an explorer link, and the receipt lands in Neon. | ignore (pass) | |
| G2.4 | No demo video, the door GIF is a still, and the repo is private. Three of the five submission items depend on these. | must fix (blocked) | Recording needs a desktop session. Upload and making the repo public need levithefirst. |

### Round G3: skeptical API owner

Questions asked: what does each admission cost me in real money? Does it hold up on a phone? Would I put it in front of my API?

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 9 | 9 |
| Credible path to production | 6 | 8 |
| Working end-to-end flow | 9 | 9 |
| Usefulness | 7 | 7 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| G3.1 | The measured sponsored fee is 5.197665 CCD (635 energy) on a 1 CCD sale. The door loses money on every admission, and nothing said so. An API owner spots it on the first explorer click. | must fix | README cost section shows the measured fee and the euro peg (1/50,000 € per energy, about €0.013 per admission), and says the demo price is below cost on purpose. GO-LIVE §3 gives the measured number and a price floor of twice the fee, priced in EURR/USDR. |
| G3.2 | Lighthouse mobile on the preview: `/agents` best practices 96 (code blocks at 11.4 px). | must fix | `.prose-herald pre code` is now 1em (13 px). |
| G3.3 | SEO 66 on every page comes from Vercel's `x-robots-tag: noindex` header on preview deployments. Production won't send it. | ignore | Platform behaviour. |
| G3.4 | Nobody outside the project runs Herald in front of a real API yet. Usefulness stays at 7 until one does. | should fix | Best lever left for first place: one real API owner behind the door before 9 Dec (levithefirst). |

### Final scores (after round G3)

| Criterion | Score |
|---|---|
| Depth of integration | 9 |
| Credible path to production | 8 |
| Working end-to-end flow | 9 (10 with the demo video) |
| Usefulness | 7 |

## After FIX_PROMPT (26 Nov 2026, Claude, three rounds again)

State: all eight fixes in code, 139 unit tests plus 12 smoke checks green, CI green, clean clone green. Not yet on testnet: the Concordium ID attestations, the agent-llm registration and CIS-8 link, the re-pin to `useherald.vercel.app`, and an e2e run with the pass. Those are Grok Bot's HANDOFF steps; scores assume they land.

### Round F1: Concordium core engineer

| Criterion | Before (G3) | After |
|---|---|---|
| Depth of integration | 9 | 10 |
| Credible path to production | 8 | 8 |
| Working end-to-end flow | 9 | 8 until HANDOFF steps 2 to 6 run, then 9 |
| Usefulness | 7 | 8 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| F1.1 | Step 7 is now a real Concordium ID ZK proof bound to the badge (nonce, ResourceID, owner credential, fresh finalized block, `verifyWithNode`). But no attestation exists on testnet yet, so the moment this branch deploys, the live door refuses every badge at step 7, including the Badged crawler. | must fix (blocked) | Can't be fixed from the sandbox (needs the identity seed on the box and gRPC on Vercel). HANDOFF step 4 is marked "run right after the redeploy". |
| F1.2 | `verifyWithNode` has only run against fakes and a sandbox-made proof that can't verify. The first real verification happens on Vercel during `pnpm id:attest`. | should fix | The attest route returns the exact SDK error if it fails; `/api/id/attestation/<badge>` re-verifies on demand. |
| F1.3 | The Linked-key step works against a real CIS-8 link on testnet (token 1519), and `cis8:link --dry-run` produced a valid `registerExternalKey` payload with an EIP-191 signature the live registry accepted. The agent's own link isn't on chain yet. | ignore (pass, blocked) | HANDOFF step 3. |
| F1.4 | No on-chain anchor for proof requests (`createAndAnchor`). | should fix | Left out on purpose (a sponsor tx per attestation). DECISIONS #18. |
| F1.5 | Pass tokens: HMAC, scope, badge and wallet bound, use counts in Neon, free checks re-run on every use. A wallet change or revocation kills the pass within a minute. | ignore (pass) | |
| F1.6 | Mainnet values: still only in `docs/GO-LIVE.md`. | ignore (pass) | |

### Round F2: Encode judge with 20 demos to watch

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 9 | 10 |
| Credible path to production | 8 | 9 |
| Working end-to-end flow | 9 | 9 (with HANDOFF steps done) |
| Usefulness | 7 | 8 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| F2.1 | `/` now opens on the live door: five visitors replaying their last real run (labelled REPLAY) and a live counter. The problem is visible in the first five seconds. | ignore (pass) | |
| F2.2 | The demo is a real content API (The Herald Dispatch, five real articles, a separate publisher payee), not a headline endpoint. | ignore (pass) | |
| F2.3 | Without `MISTRAL_API_KEY` the "Real AI agent" panel runs the scripted version. It's honest (SCRIPTED label, receipt source) but a judge will notice it isn't a model. | should fix | Needs a key from levithefirst (HANDOFF). The live path is tested with a mock model and a real provider 401. |
| F2.4 | Bring your own badge works with any testnet badge and shows the real 402 without signing anything. | ignore (pass) | |
| F2.5 | Description 227 characters; numbered list in ENCODE-COPY fixed. | ignore (pass) | |

### Round F3: skeptical API owner / investor

| Criterion | Before | After |
|---|---|---|
| Depth of integration | 9 | 9 |
| Credible path to production | 8 | 9 |
| Working end-to-end flow | 9 | 9 |
| Usefulness | 7 | 8 |

| # | Finding | Severity | Fix |
|---|---|---|---|
| F3.1 | "It blocks my traffic": answered. Free tier for unbadged visitors, log-only mode with a weekly "share of traffic with a valid badge" report, then enforce. | ignore (pass) | |
| F3.2 | "It loses money per sale": answered. 7 CCD buys a 15-minute, 50-request pass; the door refuses to run below the fee floor × 1.2; the paid line shows price, sponsored fee and pass size next to every explorer link. | ignore (pass) | |
| F3.3 | `@herald/door` still needs Herald's engine running in the same deployment; there's no hosted engine an outside API can call for the paid path yet. | should fix | GO-LIVE: publish the package, then a hosted engine. Honest in the README. |
| F3.4 | Still no outside API owner behind the door. | should fix | The log-only install path is the lowest-risk ask. |

### Final scores (after round F3)

| Criterion | Score |
|---|---|
| Depth of integration | 10 |
| Credible path to production | 9 |
| Working end-to-end flow | 9 once HANDOFF steps 2 to 7 run (8 until then) |
| Usefulness | 8 |

## After FIX_PROMPT_R2 (27 Nov 2026, Claude)

The round-2 audits ran on Thu 26 Nov 2026 against `https://useherald.vercel.app` @16a3473. These are their scores, not mine. "After" is my own estimate of what each fix should change; it isn't a re-audit, and the live parts only count once Grok Bot's HANDOFF steps have run.

| Auditor | Before (26 Nov) | What would move it |
|---|---|---|
| Sensei | 32/40 | wallet proof page (r2(6)), on-chain anchors (r2(7)), an installable package (r2(10)) |
| Promptah's panel | 0/6 for a top-3 slot, overall median 6 | no crash and one honest label (r2(1), r2(2)), a door ready for an outside publisher (r2(8)), a dated plan to production (r2(9)) |
| Tester | 77/100 | the two criticals (r2(1)), fail-closed step 7 (r2(3)), stale replays and JSON errors (r2(4)), the badge-less counter (r2(11)) |

| Fix | What it addressed | State |
|---|---|---|
| r2(1) | `/api/demo/llm` and `/api/byo` crashed on Vercel (runtime `readdirSync` of the articles). Articles are now compiled in at build time; every `/api` route answers JSON on error. | in code, smoke green; live check is HANDOFF step 2 |
| r2(2) | The AI panel said LIVE before any model answered, then printed SCRIPTED lines. It now says LIVE only after the first successful model call, and exactly one label per run. | in code, tested |
| r2(3) | Step 7 passed when the chain couldn't be reached. It now fails closed: no payment while the owner's proof can't be re-checked. | in code, tested |
| r2(4) | Replays showed rows from the old door; the README pointed at old aliases. Rows carry a schema version, replays only show current ones, and every link uses the stable URL. | in code, tested |
| r2(5) | No live model without a card. Providers come from env (Gemini native, any OpenAI-compatible endpoint such as Ollama, Mistral), with one retry on 429/503 and SCRIPTED only if none answers. | in code, tested against a real local HTTP server; Ollama CLI run is HANDOFF step 5 |
| r2(6) | An owner could only prove 18+ from a terminal. `/prove/<badge>` uses the Concordium Browser Wallet, and the attest route takes the wallet's format, bound to the badge through the challenge. | in code, tested on Grok Bot's fixture; a real wallet run is HANDOFF step 6 |
| r2(7) | Attestations had no on-chain trace. Each one gets a RegisterData anchor from the sponsor; a missing anchor never fails the door. | in code, tested; backfill is HANDOFF step 4 |
| r2(8) | The Dispatch looked like a customer and was only about Herald. It's labelled as my own dev log, has three posts about other things, and `HERALD_PUBLISHERS` puts any site behind a reverse-proxy door with one env entry. | in code, tested; no outside publisher configured |
| r2(9) | No believable path to production. `/go-live` renders the dated plan (plans, not claims), and an EURR door quotes a real 402 but never settles until enabled. | in code, tested |
| r2(10) | The package couldn't be installed. herald-door packs with types and installs from the tarball in CI; nothing is published. | CI green |
| r2(11) | Badge-less refusals didn't show in `/api/stats`. They're counted once per refusal and a failed count logs a line. | in code, tested; live check in `test:smoke:live` |
| r2(12) | Clean clone, this section, HANDOFF commands. Also: `repin:all` now records a rejected update for a revoked token instead of exiting 1. | done |

What still holds the scores back, honestly: there's no outside publisher or user, the hosted AI button depends on a free-tier Gemini key, and the wallet proof and anchors haven't run on chain yet.

## Logged-out trail (2 Dec 2026)

About five minutes, no wallet, no sign-in, nothing to install. Every link below was opened in a browser on 2 Dec 2026 and showed what is written next to it. Everything is Concordium testnet.

**On the site** (`https://useherald.vercel.app`)

1. `/` : the stage on the right is a REPLAY of the last real Badged run, with the checks it passed. Tap Stranger, Stolen badge and Revoked to see where each one is stopped. Further down, "Check it on the chain" links to the chain itself.
2. `/door` : the same stage with a Replay switch, plus "Run live test". That button is the one live payment you can make without signing in: a pre-funded demo wallet pays 7 testnet CCD and Herald's sponsor pays the fee. It finishes in about ten seconds and shows its own transaction link.
3. `/#check` : paste `JyP9YVUwEXJHHMVD1FZNJ` (or press the CIS-8 example) for the free checks, steps 1 to 7.
4. `/api/check/JyP9YVUwEXJHHMVD1FZNJ` : the same check as JSON, so you can see nothing is hidden behind the page.
5. `/receipts` : every decision the door has made, newest first, with no personal data in it.
6. `/prove` and `/prove/JyP9YVUwEXJHHMVD1FZNJ` : how the person proof works. The second page belongs to the demo badge's owner, so with any other wallet account it says so and sends you to `/register` instead of opening the proof request.

**On the chain** (CCDExplorer, testnet)

| What to look for | Link | What the page shows |
|---|---|---|
| The Agent Registry contract | https://ccdexplorer.io/testnet/instance/12802/0 | Contract `CIS-8004`, reference `<12802,0>`, standards CIS-0, CIS-2, CIS-8004 |
| The Badged demo agent's badge | https://ccdexplorer.io/testnet/token/12802/0/f405000000000000 | Token `f405000000000000` of `<12802,0>` (token 1524), one current holder |
| Its owner account | https://ccdexplorer.io/testnet/account/4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn | The account that owns the badge and has to be the one that proves it (account index 19,868) |
| A real paid admission | https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9 | "Sponsored Account Transaction", Success, a transfer of 7 CCD, fee 5.079346 CCD paid by the sponsor account (19867), 28 Nov 2026 07:52 UTC |
| The block the owner's proof was made at | https://ccdexplorer.io/testnet/block/302671e7445244dfa9f86444ab72c911a36709454631f7c485295a8f1aa4bc7c | Block 51,331,725, 26 Nov 2026 19:41 UTC. It is a block, not a transaction |
| The proof's on-chain anchor | https://ccdexplorer.io/testnet/transaction/f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888 | "Account Transaction", Success, type "data registered", sent by the sponsor account on 27 Nov 2026 06:56 UTC |

Two hashes on the replay are not transactions, and the site no longer links them as if they were: the card hash `cbec01d1…` is a SHA-256 of the agent's card (shown as plain text, and it appears three times because the card, the chain and the registry all agree on it), and `302671e7…` is the proof's block (linked to the block page above).

**With a wallet** (optional, needs the Concordium Browser Wallet on testnet with a little testnet CCD)

7. `/register` : connect the wallet, name an agent and approve two transactions (register, then pin the card that names the badge). Your wallet's account owns the badge and you pay the fee. You land on `/prove/<your badge>`.
8. On that page press "Prove with Concordium Browser Wallet". With the owner's account it asks for your Concordium ID and, once Herald has checked it, shows the badge's real verdict. With any other account it stops before asking and says whose badge it is.

What is tested and what is not: the browser flow for steps 7 and 8 is covered by unit tests and by a browser run with a mock wallet that checks every call it makes. The two signatures themselves have not been run through a real Concordium Browser Wallet by me yet.
