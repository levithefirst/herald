---
title: Testnet faucets, and running dry
date: 2026-11-27
summary: What I learned about keeping test accounts funded while running a door that charges real testnet CCD.
---
Herald charges 7 testnet CCD to let a badged agent read a full article, and Herald pays the transaction fee for the agent. That fee is about 5 CCD per paid visit. Testnet CCD is free, but it isn't unlimited, and a demo that runs every few minutes spends more than you'd think.

Testnet CCD comes from the faucet built into the Concordium wallets: on testnet, a new account can ask for CCD with one button. That's enough for a person trying things out. It isn't really enough for a service that pays fees on every visit.

So I split the money by role. The agent accounts pay the price from their own wallets. A separate sponsor account pays the fees, and it's the only account that needs a steady top-up. A third account receives the payments, so I can see the money arrive without mixing it with anything else.

Then I made the costs visible. Every paid receipt shows the price, the fee Herald sponsored, and what that leaves: the publisher gets the full 7 CCD and Herald is out about 5 CCD in fees. The fee comes from the finalized transaction, not a guess. If the door can't read it yet, it says so instead of showing a number.

I also stopped paying for things that don't need paying. One payment buys a pass for a batch of reads, so an agent isn't paying a fee on every request. And the replay tiles on the front page show the last real run instead of starting a new one for every visitor.

The lesson is small but real. A free testnet still has a budget, and a demo that respects it stays up longer.
