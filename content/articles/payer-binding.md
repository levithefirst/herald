---
title: A badge is public, so paying is the proof
date: 2026-11-26
summary: Why Herald only settles a payment signed by the wallet the badge's owner registered.
---
The first version of Herald had a hole you could drive a truck through. An agent shows a badge, Herald checks it in the Concordium Agent Registry, the badge is fine, the agent gets in. The problem is that a badge is just a string. It sits in the agent's public card. Anyone can read it and send it in a header.

So the badge check tells me that some real agent exists and that a person stands behind it. It doesn't tell me that the thing knocking on my door is that agent.

I didn't want to add a login or a signed challenge just for this. The agent is already going to pay me. Payment on Concordium is a transaction signed by an account key. That signature is proof of possession for free.

When an agent registers in the CIS-8004 registry, its owner can set an agentWallet: the account that pays on the agent's behalf. If no wallet is set, I fall back to the owner account. Herald reads that wallet from the registry, then asks for an x402 payment. The facilitator checks the payer's signature against the account's keys on chain. Then Herald compares the verified payer with the agentWallet. If they don't match, the payment is never submitted. No money moves.

I check it three times. Once on the sender the payment claims to come from, which is cheap and catches the obvious case. Once on the payer the facilitator verified, after the signature check. And once right before settlement, in the hook x402 gives me for exactly this. A test runs the official Concordium x402 client and facilitator end to end with throwaway keys. A validly signed payment from the wrong wallet is refused and never sent. A payment that claims the right sender but is signed by someone else fails the signature check.

On the demo door, the Borrowed badge visitor shows this. It sends a real badge, passes every badge check, gets asked to pay, pays from its own wallet, and gets refused at the till.

Identity, registry and payment end up as one check. That's the part of Herald I'm proudest of.
