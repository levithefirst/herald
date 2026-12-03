---
title: I measured the fee, and my price was wrong
date: 2026-11-26
summary: The first paid admission cost the sponsor more than the agent paid. Here's the number and what I changed.
---
Herald sponsors the transaction fee for every agent that pays at the door. The agent signs a transfer, Herald's facilitator co-signs as sponsor, and the agent pays zero fees. That's a nice experience for the agent. It also means the fee is my cost, so I should know what it is.

My first demo charged 1 CCD per admission. Then the first real paid admission finalized on testnet, transaction bf32ec8e…a989, and the sponsor's side of it cost about 5.197665 CCD, for 635 energy. The agent paid me 1 CCD and I paid more than five to let it in.

Nobody would notice that in a demo. Anyone who clicked the explorer link would. And it's the kind of mistake that would sink a real business: every customer makes you poorer.

So I changed two things.

First, one payment now buys a pass instead of a single request: fifteen minutes and up to fifty requests on the same kind of resource. The price went up to 7 CCD, above the measured fee, which works out to about 0.14 CCD per article if the pass is used fully. Repeat requests with the pass take no new transaction and no new fee.

Second, the door refuses to start if the price is set below the measured fee floor times 1.2. If I or anyone running Herald sets a price that loses money on every sponsored payment, it fails loudly at boot instead of quietly bleeding.

The real fix on mainnet is pricing in a stablecoin like EURR. The x402 package for Concordium already supports protocol-level tokens. On testnet those tokens need a manual issuance, so the live demo stays in CCD for now, with the stablecoin path built and tested behind a switch.

Every settlement records the sponsor's cost from the finalized transaction, so the number on this page comes from the chain, not from my guess.

Later, on 28 November, the same 635 energy cost 5.079346 CCD (transaction f37c09e9…), because the CCD price had moved. In euros it is the same both times: Concordium prices energy in euros, 1/50,000 € per energy, so 635 energy is €0.0127.
