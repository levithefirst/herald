---
title: What broke when gRPC wasn't there
date: 2026-11-26
summary: Two of the three machines I build Herald on can't reach Concordium's gRPC port. Here's how I worked around it without faking anything.
---
I build Herald from a phone. The code is written in a cloud sandbox, the testnet accounts live on a separate operator box, and the app runs on Vercel. Only one of those three can reach Concordium's gRPC endpoint on port 20000. The sandbox can't. The operator box can't either.

That's a problem, because a lot of Herald needs the chain directly: reading which credentials an account has, the latest finalized block, submitting registry transactions, and the payment facilitator itself.

I didn't want to mock any of it. So I split the work by where it can run.

Everything that needs gRPC runs on Vercel, where it works. There's an admin self-test route that checks the block height, the Identity Providers, balances and the facilitator from inside the deployment.

The operator box signs registry transactions locally and submits them through Concordium's testnet wallet-proxy, a plain HTTPS API that can return an account's nonce, take a raw transaction and report its status. Signing doesn't change. Only the transport does.

The sandbox reads everything else from the hosted Agent Registry service, which has both an MCP endpoint and REST routes, and unit-tests the gRPC paths with recorded fixtures and fakes.

The thing that actually broke was subtler. The x402 client asks gRPC for the payer's next nonce before it signs. On the operator box that call just hung. The fix was to give the client a nonce from the wallet-proxy instead. Same signature, same transaction, different way of asking how many transactions the account has sent.

The lesson I took from it: write down where each piece is allowed to run, and make every script that a person runs work on the worst machine you have.
