# Encode submission copy (draft, levithefirst submits)

## Project Name

Herald

## Project Description (280 characters max)

Herald is the doorman for AI agents. It checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is. Concordium Agent Registry, ID and x402 in one check.

<!-- 219 characters -->

## Long description

### What I built

I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real, accountable person stands behind it, before it could pay to get in?

Herald is a door you put in front of an API. An agent knocks with its Verified by Concordium badge. Herald checks the badge, asks it to pay 1 CCD, and only lets it in if the payment comes from the wallet the badge's owner registered. You learn that a person who proved they're over 18 with Concordium ID is accountable for the agent. You never learn who.

### How it works

1. The agent sends its badge. Herald looks it up in the CIS-8004 Agent Registry, checks it's active, fetches the agent's card and hashes it itself, and compares that with the hash pinned on chain.
2. The badge's owner has proved with Concordium ID, in zero knowledge, that they're over 18. The proof is bound to the badge and checked on chain. Herald never sees the birthday.
3. Herald answers 402 with an x402 `exact` payment request in CCD. The agent signs a sponsored transaction, so it pays no fees.
4. Herald only settles the payment if it was signed by the badge's registered agentWallet. A copied badge passes the free check and fails here, before any funds move.

It's live on testnet: a stranger, a revoked agent and a borrowed badge get turned away, and the real agent pays 1 CCD and gets in. The first paid admission is on CCDExplorer with the fee paid by Herald's sponsor account.
5. The payment finalizes on chain and the agent is admitted. Every decision leaves a receipt with explorer links and no personal data.

### Concordium components used

- Agent Registry (CIS-8004 `<12802,0>` on testnet) through the hosted MCP service: `check_badge`, `get_agent_wallet`, `contract_info`, and the builder tools to register Herald and the demo agents.
- Verified by Concordium badge in an ERC-8004 / A2A Agent Card; Herald has its own badge and card.
- Concordium ID: a zero-knowledge account-credential proof (VerifiablePresentationV1) that the owner is over 18, bound to the badge, verified on chain with `verifyWithNode`.
- x402 `exact` scheme on Concordium with protocol-level sponsored transactions, run through Herald's own facilitator.

### Go-live plan

Mainnet registry `<10082,0>`, real Identity Providers, prices in EURR or USDR instead of CCD, a funded sponsor account with per-seller budgets, and a middleware package for Next.js, Express and Hono. Full plan with the abuse model and what I'll measure: `docs/GO-LIVE.md`.

### What's next

A drop-in `@herald/door` package, an MCP tool so MCP agents can knock, and an optional "owner is 18+" gate using a zero-knowledge proof.

## Challenges & Tracks

Concordium Trusted Agents Hackathon. Challenge: agents with verifiable identity that can pay. Herald covers identity (Concordium ID), the Agent Registry, and payments (x402) in one flow.

## Team Members

levithefirst

## Links checklist

| Item | Link | Status |
|---|---|---|
| Public repo | _repo URL once levithefirst makes it public_ | waiting on levithefirst |
| Demo video (3 min max) | _upload link_ | waiting on recording (Grok Bot) and upload (levithefirst) |
| CCDExplorer link | https://ccdexplorer.io/testnet/transaction/bf32ec8e33fbf66b210673a57ac92266e31f75a92754bce77adac93a6713a989 | done (first paid admission, fee sponsored) |
| Live demo | https://herald-git-ccr-fa6a4ebd-3qac2c-levithefirst-1227s-projects.vercel.app/door | live (public preview) |
| Presentation | _slides link_ | optional, not made yet |
| Go-live plan | `docs/GO-LIVE.md` in the repo | done |
| Project image | `public/brand/og-image.png` (1200×630) | done |
