# Going live

Herald runs on Concordium testnet today. This is what it takes to run it for real, and what I'd measure. No traction is claimed here because there isn't any yet. Rows marked Done have happened, with evidence; the rest is a plan.

## 0. The plan, 27 November 2026 to 31 January 2027

| By | Plan |
|---|---|
| 27 Nov 2026 | **Done.** The three Concordium ID attestations anchored on chain, one RegisterData tx each from the sponsor: [f8d0a624…](https://ccdexplorer.io/testnet/transaction/f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888), [82ef3e97…](https://ccdexplorer.io/testnet/transaction/82ef3e97edbedea94f536c1680750f72c86d76ff93772f3ceb08a9b7639f327f), [fe369e20…](https://ccdexplorer.io/testnet/transaction/fe369e20e2b81a579e6c3ef0810e7c8b4a9e92d7edb698beb27ccb4e35a0f44d). Evidence: [docs/evidence/e2e-2026-11-27-r2.md](docs/evidence/e2e-2026-11-27-r2.md). |
| 27 Nov 2026 | **Done.** [herald-door](https://www.npmjs.com/package/herald-door) published on npm (`npm i herald-door`): 0.1.0 on 27 Nov 2026, then 0.1.1 the same day with the free-tier IP fix (Vercel's own client-IP header, not `x-forwarded-for`) and package metadata. |
| 27 Nov 2026 | **Done.** Read the mainnet registry addresses from `contract_info` with `network: mainnet` (read-only): `<10082,0>` and `<10081,0>`, the same as Concordium's docs, on the same module versions as testnet. Evidence: [docs/evidence/mainnet-registry-2026-11-27.md](docs/evidence/mainnet-registry-2026-11-27.md). |
| 27 Nov 2026 | **Done.** A mainnet badge check in log-only mode (registry lookup only, read-only, no key, no money): `pnpm check:mainnet-badge` found the mainnet registry at `<10082,0>` with 5,501 agents registered. Herald has no mainnet badge of its own, so none was checked. Evidence: [docs/evidence/mainnet-check-2026-11-27.md](docs/evidence/mainnet-check-2026-11-27.md). |
| 27 Nov 2026 | **Done.** Mainnet config written behind a flag that stays off (`HERALD_NETWORK=mainnet` plus `HERALD_MAINNET_ENABLED`, in `lib/network.ts`): it refuses to start without a funded sponsor, and this build refuses to boot on mainnet at all. |
| 27 Nov 2026 | Today: the door runs on Concordium testnet at useherald.vercel.app. No users, no partners. |
| 31 Dec 2026 | Register a company, which the grants programme needs. Run the ops checklist below against testnet. |
| 15 Jan 2027 | Fund a mainnet sponsor account for 5,000 sponsored admissions: about €65 at the euro-pegged fee (635 energy at 1/50,000 € each is about €0.013 an admission), in CCD at that day's rate. |
| 31 Jan 2027 | One paid admission on mainnet at a tiny price, then a grant application with three milestones. First partner slot: open. |

### Before judging (by 9 Dec 2026)

Only things that can still happen before the deadline, each with who it's waiting on.

- A Concordium Browser Wallet proof recorded on [/prove](/prove/JyP9YWaRAYoD7Uj4rKAsi): waiting on levithefirst (the extension and a testnet identity).
- The test-stablecoin request to Concordium (HTUSD, or test EURR): waiting on levithefirst's OK.
- A first outside publisher in log-only mode: waiting on levithefirst.
- A mainnet badge check in log-only mode (registry lookup only, no money): done 27 Nov 2026, evidence [docs/evidence/mainnet-check-2026-11-27.md](docs/evidence/mainnet-check-2026-11-27.md).

### What a first outside publisher gets

Their own payTo (payments go straight to their account), their own price, receipts under their own name, and log-only mode first, so nothing is blocked until their numbers say so. It's one `HERALD_PUBLISHERS` entry, and [/publish](/publish) generates it. No publisher has signed up; the slot is open.

### Ops checklist before mainnet

- Sponsor balance alert below a threshold (the balance is already on `/api/health`), topped up from revenue.
- Keys only in the host's secret store; no key ever in the repo, a log or a chat.
- Rotate `HERALD_PASS_SECRET` and the admin token; check that old passes stop working.
- Database backups on, and a restore tried once.
- Rate limits and the demo caps reviewed for mainnet prices.
- An incident note: how to switch the door to log-only in one env change, and who to tell.

## 1. The mainnet switch

Mainnet is a config change plus a code change I deliberately haven't made. `lib/config.ts` refuses to boot unless `CONCORDIUM_NETWORK=testnet`, and every signing script refuses too. To go live:

| Setting | Testnet (today) | Mainnet |
|---|---|---|
| Chain id (CAIP-2) | `ccd:4221332d34e1694168c2a0c0b3fd0f27` | `ccd:9dd9ca4d19e9393877d2c44b70f89acb` |
| CIS-8004 Agent Registry | `<12802,0>` | `<10082,0>` |
| CIS-8 External Key Registry | `<12801,0>` | `<10081,0>` |
| gRPC | `grpc.testnet.concordium.com:20000` | `grpc.mainnet.concordium.software:20000` |
| Explorer | `ccdexplorer.io/testnet` | `ccdexplorer.io/mainnet` |
| x402 network | `CONCORDIUM_TESTNET_CAIP2` | `CONCORDIUM_MAINNET_CAIP2` |

Steps: add `mainnet` to the allowed values in `lib/config.ts`, read the registry address from `contract_info` with `network: mainnet` at boot and compare it to `TRUSTED_REGISTRIES`, swap the network constant in `lib/x402.ts`, and run the full test suite plus one paid admission with a tiny price before announcing anything.

## 2. Real identities

On mainnet the Identity Providers are real KYC providers, so "a person stands behind it" means a document check, not a mock identity. Herald still only learns that the statement holds (a real, accountable person stands behind the badge) and the IdP's name. For users in Nigeria, the plan is to point people at whichever Concordium IdP accepts a NIN-backed identity; I will confirm which providers do before launch rather than guess here.

## 3. Sponsor account and fees

Herald's facilitator sponsors every payment, so paying agents need no CCD for fees. That costs Herald the fee of one sponsored simple transfer per admission. The door records the sponsor's cost of every settlement from the finalized transaction. Measured on testnet: 635 energy per sponsored CCD transfer. Fees are pegged in euros (1/50,000 € per energy on both testnet and mainnet), so that's about €0.013 per admission, whatever CCD trades at. The door already refuses to run the paid path if its CCD price is below `HERALD_FEE_FLOOR_MICROCCD` (default 5.2 CCD) × 1.2. The demo charges 7 CCD for a pass, so one sale covers one fee with margin, and the pass spreads it over up to 50 requests. I'll publish the measured mainnet average from the first 100 admissions.

| Per paid sale (testnet, measured) | CCD |
|---|---|
| Agent pays | 7.00 |
| Sponsor pays the network fee | 5.20 |
| Margin before the pass is used | 1.80 |
| Requests the pass covers | up to 50 |
| Price per article at full use | 0.14 |

- Keep the sponsor account topped up from Herald's own revenue, with an alert below a threshold (the balance is already on `/api/health`).
- Per-seller limits: when Herald holds the door for other API owners, each seller gets a daily sponsored-fee budget. Over budget, the door asks the agent to pay its own fee (plain x402 without sponsorship) instead of failing.
- The facilitator only sponsors payments to registered payees (today: Herald's own payTo), so nobody can point it at a random address and burn the sponsor's balance.

## 4. Pricing in stablecoins

The stablecoin path is built: `HERALD_PRICE_ASSET=EURR` (or `USDR`) with `HERALD_PRICE_ATOMIC` makes the door's 402 ask for that protocol-level token, and `@x402/concordium` reads its decimals from chain on the paying side. A unit test checks the EURR 402. The live demo stays in CCD because testnet EURR has no public faucet; Concordium issues it on request. Meanwhile [/api/p/dispatch-eurr/fast-lane](https://useherald.vercel.app/api/p/dispatch-eurr/fast-lane) is a labelled EURR door: without a badge it shows the EURR quote (0.1 EURR, the payee, `quoteOnly: true`) with the banner "Quote only: Concordium hasn't issued testnet EURR to Herald yet"; with a badge it returns a real x402 402 priced in EURR; and it refuses any payment until `HERALD_EURR_ENABLED=true`. Once a Herald account holds test EURR, that's the one switch. If Concordium issues Herald its own test token instead (metadata at `/plt/htusd.json`, HTUSD, no value), the same door can price in it.

## 5. How people would actually use it

1. **Middleware package [herald-door](https://www.npmjs.com/package/herald-door)** (0.1.1 on npm, `npm i herald-door`) for Next.js, Express and Hono: one line in front of a route, calling `/api/check` (free) or running the full door (paid).
2. **An MCP server that wraps any tool**: an MCP tool call goes through the door first, so a tool owner can require a badge and a payment per call.
3. **An A2A gateway**: Herald sits in front of an A2A agent and checks the calling agent's card and badge before forwarding.

Payment finality is about 10 seconds, so paying per request suits pay-per-report APIs, not chatty ones. For those, the door will issue a short-lived access token after one payment: bound to the badge, signed by Herald, valid for N requests or M minutes. The badge check still runs on every request (cached), so a revoked agent is cut off within a minute.

Three segments I'd go after, in this order. None of them is a partner; I haven't talked to anyone yet.

1. **Indie and news publishers** who are being crawled by AI agents and want paid access for the accountable ones without losing their free readers. That's what The Herald Dispatch demonstrates.
2. **Paid data and API sellers already on x402**, who have the payment part and lack a way to know who's paying.
3. **Metered MCP tool servers**, where every tool call costs the owner money and a badge plus a pass is a cleaner gate than an API key.

The install path for all three is log-only first: a week of numbers on how much of their agent traffic already carries a valid badge, then enforce.

## 6. Abuse model

| Attack | What stops it |
|---|---|
| Copying someone else's badge | Payer binding: the payment must be signed by the badge's registered agentWallet. The facilitator verifies the signature against the account's on-chain keys. A copied badge fails before any funds move. |
| Swapping the agent's card after registration | Herald re-fetches the card and compares its SHA-256 with the hash pinned on chain, as well as trusting the registry's own check. |
| Replaying an old PAYMENT-SIGNATURE | Concordium account nonces make a settled transaction unrepeatable; Herald also refuses a payment header it has already seen. Expiry is at most 5 minutes. |
| A revoked agent still getting in | The badge check is cached for 60 seconds, so revocation reaches the door within a minute. A paying customer could set this lower at the cost of more registry calls. |
| Draining the sponsor | Sponsoring only for registered payees, per-seller budgets, the demo runner's per-IP and daily caps. |
| Registry or chain down | Fail closed: the door refuses with "I couldn't reach the Agent Registry, so I'm keeping the door shut." Nobody is let in on a guess. |
| Fake registry | Only registries on the `TRUSTED_REGISTRIES` allow-list are accepted. |

## 7. Funding

The Concordium grants programme pays in milestone tranches and needs a registered company. Plan: register a company after the hackathon, then apply with three milestones (mainnet launch with one paying API, middleware package with two integrations, stablecoin pricing and per-seller budgets).

## 8. What I'll report

Only numbers the receipts table can produce: admissions and refusals per week, refusals by reason (no badge, revoked, borrowed badge, card changed), distinct agents (by badge), distinct owners (by owner hash), sponsored fees spent, and median time from knock to admitted.
