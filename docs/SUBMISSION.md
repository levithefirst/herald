# Encode submission: ready-to-paste fields

Written Fri 27 Nov 2026 from facts in this repo and on chain. levithefirst submits this; nothing here has been submitted. Every tx below was checked as finalized and successful on testnet (wallet-proxy `submissionStatus`) on 27 Nov 2026. The demo video is https://youtu.be/VX0UaUnwRvk. Make sure the repo is public before submitting.

## Project name

Herald

## One-liner

Herald is the doorman for AI agents: it checks that a real, verified adult stands behind an agent, then lets it pay per page, without ever learning who that person is.

## Project description (280 characters max)

Herald is the doorman for AI agents. Badged agents prove a real person, over 18, birthday never shown, stands behind them with Concordium ID, then pay per page from their own wallet. Everyone else keeps your free tier. Agent Registry, ID and x402 in one check.

<!-- 227 characters, same as docs/ENCODE-COPY.md -->

## Description

I built Herald for @ConcordiumNet. The idea is simple: what if every AI agent that knocked on your API had to show you that a real person, over 18, birthday never shown, stands behind it, before it could pay to get in?

Herald is a door you put in front of an API. A badged agent shows its Verified by Concordium badge. Its owner has proved with Concordium ID, in zero knowledge, that a real person, over 18, birthday never shown, stands behind it. And it pays from the wallet its owner registered. You learn that someone is accountable for the agent. You never learn who. Agents without a badge keep the free tier: a teaser, then a polite 429.

The demo publisher is The Herald Dispatch, my own dev log run as a publisher so you can try the door. It isn't a customer. It charges 7 testnet CCD for a 15-minute pass covering up to 50 articles. A real AI agent (Gemini 3.1 Flash-Lite on Google AI Studio's free tier) reads the index, checks the price against its budget, pays through Herald's MCP tools, and writes its summary from what the tools returned.

## What's built

- **The door, 11 steps.** These run on every visit:
  1. The badge is looked up in the CIS-8004 Agent Registry.
  2. Herald checks the registry is a trusted one.
  3. It checks the agent is active and not revoked.
  4. It re-hashes the agent's card and compares it with the hash pinned on chain.
  5. It shows the agent's Identity Provider.
  6. It checks the CIS-8 linked key if the agent has one. The Badged demo agent has none, so step 6 passes as "no linked key (optional)"; the AI agent's badge has one and shows the on-chain check.
  7. It checks that a real person, over 18, birthday never shown, stands behind the agent (a zero-knowledge Concordium ID proof), re-verified on chain and failing closed.
  8. It sends an x402 402 quote.
  9. It checks the payer is the badge's agentWallet.
  10. It settles the sponsored payment on chain.
  11. The agent is admitted.
- **Four demo visitors, live.**
  - Anonymous scraper: free tier.
  - Revoked crawler: refused at step 3.
  - Borrowed badge: refused at step 9, with no money moved.
  - Badged crawler: pays once, then reuses its pass.
- **A real AI agent with a wallet.**
  - It runs live on Gemini, with a fallback model for the summary.
  - Its summary is built from tool results, so it can't claim a payment that didn't happen.
  - It reuses its pass across runs.
  - Only one run uses a wallet at a time: the second gets a 409 and pays nothing.
- **Receipts for every decision.**
  - Each shows the price, the fee Herald sponsored, and the net to the publisher.
  - Explorer links, and no personal data.
  - A public counter of admissions and refusals.
- **`herald-door` on npm** (https://www.npmjs.com/package/herald-door). It's middleware for Next.js and Express with a free tier and log-only mode. `/publish` generates a publisher's config entry in the browser.
- **A hosted MCP server** (`/api/mcp`), so MCP agents can knock.
- **`/prove/<badge>`.** It asks the Concordium Browser Wallet for the proof that a real person stands behind the badge.
- **A labelled EURR quote door.** It's quote only, because testnet EURR hasn't been issued to Herald.
- **A dated go-live plan** at `/go-live` (`docs/GO-LIVE.md`). It covers:
  - the mainnet registry addresses, read and checked read-only
  - the mainnet config behind a flag that stays off
  - a mainnet badge check in log-only mode
  - costs, the abuse model, and what I'll measure
  - It says plainly: no users, no partners yet.

## Concordium features used

- **Agent Registry, CIS-8004** `<12802,0>` on testnet, through Concordium's hosted MCP service: `check_badge`, `agent_of`, `get_agent_wallet`, `agent_history`, `contract_info`, plus the builder tools to register Herald and the demo agents. The mainnet registry `<10082,0>` was read in log-only mode.
- **Verified by Concordium badge** in an ERC-8004 / A2A agent card. Herald has its own badge, `JyP9YWaRAYoD7Uj4rKAsi`.
- **Concordium ID.** A zero-knowledge account-credential proof (VerifiablePresentationV1, one statement on the account credential) that a real person, over 18, birthday never shown, stands behind the badge, bound to it, verified on chain with `verifyWithNode`, and each attestation anchored on chain. Nothing personal is shown.
- **CIS-8 External Key Registry** `<12801,0>`. The AI agent's Ethereum key (`0x4510…03fB`) is linked and checked on chain.
- **x402 `exact` payments on Concordium** (`@x402/concordium`), with protocol-level sponsored transactions through Herald's own facilitator. The agent pays no fee, and Herald pays about 5 CCD per admission.

## Tx evidence (Concordium testnet)

| What | Tx |
|---|---|
| Badged crawler pays 7 CCD (fee sponsored) | [18367571…](https://ccdexplorer.io/testnet/transaction/18367571feabc348cf3b0bbfa4f7e456be5402fe03de3fc26644820419eddb01) |
| Badged crawler pays once, then reuses its pass | [8f1df1a6…](https://ccdexplorer.io/testnet/transaction/8f1df1a6416798454e706b0db9246d9b1a4abf9cac70df01af28495fb2bba579) |
| AI agent (Gemini, LIVE) pays 7 CCD | [b34c9f11…](https://ccdexplorer.io/testnet/transaction/b34c9f11ba39723aaa18c1427bb7c2c0bfb68c46dd8b092726c41410f0d88d5f) |
| AI agent pays, and its next run reuses the pass | [67a09735…](https://ccdexplorer.io/testnet/transaction/67a0973598e4fd6fdfd750312765e9d53b2a93e2ff07b6f77fc1fd27f4a21979) |
| Revoked crawler's badge revoked by its owner | [05f40c7a…](https://ccdexplorer.io/testnet/transaction/05f40c7a09ae4e16ac6ce1953eaabccad23848f4c3f0f12b572859660a64134e) |
| Person attestations (zero-knowledge) anchored on chain | [f8d0a624…](https://ccdexplorer.io/testnet/transaction/f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888), [82ef3e97…](https://ccdexplorer.io/testnet/transaction/82ef3e97edbedea94f536c1680750f72c86d76ff93772f3ceb08a9b7639f327f), [fe369e20…](https://ccdexplorer.io/testnet/transaction/fe369e20e2b81a579e6c3ef0810e7c8b4a9e92d7edb698beb27ccb4e35a0f44d) |
| CIS-8 key link for the AI agent | [7eb9b662…](https://ccdexplorer.io/testnet/transaction/7eb9b6620e6e60d5e71ece5bb6982960a4c5cc198499baea4e62b47c2ad49a4f), [e25c1c9f…](https://ccdexplorer.io/testnet/transaction/e25c1c9f7dc693a06bddb07b97cea924a852f08d0134410a3ff2efe9381ac0be) |
| Owner-registered badge `JyP9WMomMnpViYS5wqbw4` (own Browser Wallet, 2 Dec 2026, 9:34 PM WAT): registered, proved that a real person, over 18, birthday never shown, stands behind it, ADMITTED | [45e8b450…](https://ccdexplorer.io/testnet/transaction/45e8b450829e6985025ba08eddee1d486d6f8e5c66a5a3041f27dbdc40b81252), [c6af8b72…](https://ccdexplorer.io/testnet/transaction/c6af8b7228dfb3d297ae5a20ba96238bc3fa406d233e57c364c6210ebaecde60) |

All receipts: https://useherald.vercel.app/receipts

## Links

| Field | Value |
|---|---|
| Live demo | https://useherald.vercel.app (the door: https://useherald.vercel.app/door) |
| Repo | https://github.com/levithefirst/herald (make it public before submitting) |
| npm | https://www.npmjs.com/package/herald-door |
| Demo video | https://youtu.be/VX0UaUnwRvk |
| Go-live plan | https://useherald.vercel.app/go-live |
| Project image | `public/brand/og-image.png` |

## Challenge and team

- **Challenge:** Concordium Trusted Agents Hackathon: agents with verifiable identity that can pay. Herald covers Concordium ID, the Agent Registry and x402 payments in one flow.
- **Team:** levithefirst
