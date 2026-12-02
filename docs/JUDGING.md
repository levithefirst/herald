# Logged-out trail

A short path through Herald, checked on 2 Dec 2026.

About five minutes, no wallet, no sign-in, nothing to install. Every link below was opened in a browser on 2 Dec 2026 and showed what is written next to it. Everything is Concordium testnet.

**On the site** (`https://useherald.vercel.app`)

1. `/` : the stage on the right is a REPLAY of the real paid Badged run, with each check it passed and its settlement (the 7 CCD transaction in the table below). Tap Stranger, Stolen badge and Revoked to see where each one is stopped. Further down, "Check it on the chain" links to the chain itself.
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

What is tested and what has been run: the browser flow for steps 7 and 8 is covered by unit tests and by a browser run with a mock wallet that checks every call it makes. It has also been run for real. On 2 Dec 2026 the owner registered badge `JyP9WMomMnpViYS5wqbw4` from his own Concordium Browser Wallet and proved it at `/prove`; its free check passes steps 1 to 7 (https://useherald.vercel.app/api/check/JyP9WMomMnpViYS5wqbw4). The two registry transactions, both "Account Transaction", Success, "contract updated" on `<12802,0>` from account index 19,916, with the fees paid by that account (22.797259 and 17.935119 CCD):

| Step | Link |
|---|---|
| 1 of 2, register | https://ccdexplorer.io/testnet/transaction/45e8b450829e6985025ba08eddee1d486d6f8e5c66a5a3041f27dbdc40b81252 |
| 2 of 2, pin the card that names the badge | https://ccdexplorer.io/testnet/transaction/c6af8b7228dfb3d297ae5a20ba96238bc3fa406d233e57c364c6210ebaecde60 |
