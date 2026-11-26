# Outreach drafts (not sent)

Drafts only. Nothing here has been sent. levithefirst sends each one himself, or tells Grok Bot exactly who to send it to, after he approves it.

## 1. To an API or publisher owner (Fix 2: one real API behind the door)

Who: one person who runs a public API or a site that AI crawlers scrape. Candidates: an Encode builder with a live endpoint, a Discord peer, or one of my own public endpoints. Channel: DM on X or Discord.

> Hey [name], I'm building Herald for the Concordium Trusted Agents hackathon. It sits in front of an API and lets AI agents in only if a real person has vouched for them on Concordium, then makes them pay per call. Agents without a badge keep your normal free tier, so nothing breaks.
>
> Would you let me put it in front of one route of [their API / site] on testnet for a week? It can run in log-only mode first, so it blocks nothing and just tells you how much of your agent traffic was accountable. I'd do the setup. All I'd ask for is one honest line about whether you'd keep it.
>
> Here's the live door if you want to poke at it: [preview link]

## 2. Encode office hours ask

Who: the Concordium team at Encode office hours (Fri 27 Nov or Tue 1 Dec, 4:00 PM WAT, if those slots are still on), or the hackathon Discord's office-hours channel.

> Hi, I'm levithefirst, building Herald solo for the Concordium Trusted Agents hackathon. It's a doorman for AI agents: it checks the CIS-8004 badge, re-hashes the agent card, checks a Concordium ID zero-knowledge proof (owner is 18+) bound to the badge, and only settles the x402 payment if it's signed by the badge's agentWallet. A copied badge fails before any money moves.
>
> Three quick questions:
> 1. I missed Checkpoint 1. Is that a problem for final judging?
> 2. Could you issue some testnet EURR or USDR to one of my testnet accounts, so I can price in a stablecoin instead of CCD? Address: [herald payTo or sponsor address].
> 3. Is an account-credential proof with VerifiablePresentationV1 the route you'd expect for agent owners, or would you rather see identity credentials or the Verify & Access flow?
>
> Happy to show the live payer binding in two minutes if there's time.
