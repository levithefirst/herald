# Encode submission copy (draft, levithefirst submits)

The current ready-to-paste fields, with checked tx links, are in `docs/SUBMISSION.md`.

## Project Name

Herald

## Project Description (280 characters max)

Herald is the doorman for AI agents. Badged agents prove a real person, over 18, birthday never shown, stands behind them with Concordium ID, then pay per page from their own wallet. Everyone else keeps your free tier. Agent Registry, ID and x402 in one check.

<!-- 227 characters -->

## Long description

### What I built

I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real person, over 18, birthday never shown, stands behind it, before it could pay to get in?

Herald is a door you put in front of an API. Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier. A badged agent shows its Verified by Concordium badge, its owner has proved with Concordium ID that a real person, over 18, birthday never shown, stands behind it, and it pays from the wallet the owner registered. You learn that a real person is accountable for the agent. You never learn who.

The demo is The Herald Dispatch, a tiny publisher that charges AI crawlers per article, with Herald at the door. There's also a real AI agent (Gemini 3.1 Flash-Lite, Google AI Studio free tier) that decides whether the price fits its budget and pays through Herald's MCP tools.

### How it works

1. The agent sends its badge. Herald looks it up in the CIS-8004 Agent Registry, checks it's active, fetches the agent's card and hashes it itself, and compares that with the hash pinned on chain.
2. If the agent also runs as an Ethereum key, it can link that key with CIS-8, and Herald checks the link on chain. The link is optional: an agent with none passes this step as "no linked key (optional)", which is what the Badged demo agent's receipt shows.
3. A real person, over 18, birthday never shown, stands behind the agent: the badge's owner proved it with Concordium ID, in zero knowledge. The proof is bound to the badge and verified on chain. Herald never sees anything personal.
4. Herald answers 402 with an x402 `exact` payment request: 7 CCD for a 15-minute pass covering up to 50 articles. The agent signs a sponsored transaction, so it pays no fees.
5. Herald only settles the payment if it was signed by the badge's registered agentWallet. A copied badge passes the free checks and fails here, before any funds move.
6. The payment finalizes on chain and the agent is admitted. Its next requests use the pass, with no new payment. Every decision leaves a receipt with explorer links and no personal data.

Visitors without a badge keep the free tier: a teaser, then a polite 429. A badge that fails a check is refused with the failing step.

It's live on testnet: an anonymous scraper gets the free tier, a revoked agent and a borrowed badge are turned away, and the real agent pays and gets in. The first paid admission is on CCDExplorer with the fee paid by Herald's sponsor account.

### Concordium components used

- Agent Registry (CIS-8004 `<12802,0>` on testnet) through the hosted MCP service: `check_badge`, `agent_of`, `get_agent_wallet`, `agent_history`, `contract_info`, and the builder tools to register Herald and the demo agents.
- Verified by Concordium badge in an ERC-8004 / A2A Agent Card; Herald has its own badge and card.
- Concordium ID: a zero-knowledge account-credential proof (VerifiablePresentationV1) that a real person, over 18, birthday never shown, stands behind the badge, bound to it, verified on chain with `verifyWithNode`.
- CIS-8 External Key Registry `<12801,0>`: the AI agent's Ethereum key, linked and signature-checked on chain.
- x402 `exact` scheme on Concordium with protocol-level sponsored transactions, run through Herald's own facilitator; EURR/USDR pricing built behind a switch.

### Go-live plan

Mainnet registry `<10082,0>`, real Identity Providers, prices in EURR or USDR, a funded sponsor account with per-seller budgets, and the herald-door middleware (on npm: `npm i herald-door`) installed in log-only mode first. Full plan with costs, the abuse model and what I'll measure: `docs/GO-LIVE.md`.

### What's next

Try herald-door (now on npm) with one real publisher in log-only mode, and move prices to a stablecoin.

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
| Live demo | https://useherald.vercel.app/door | live (branch preview on the stable domain) |
| Presentation | _slides link_ | optional, not made yet |
| Go-live plan | `docs/GO-LIVE.md` in the repo | done |
| Project image | `public/brand/og-image.png` (1200×630) | done |
