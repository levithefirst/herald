# Demo script (2:50)

Record at 1920×1080 in a desktop browser (Grok Bot). Phone-width inserts are optional. Every run is live on testnet; if anything has to be shown from the last run, the REPLAY label must be on screen.

Voice-over is mine, first person, calm, no music under the talking.

| Time | Shot | Voice-over |
|---|---|---|
| 0:00–0:15 | Cold open on `/door`, dark. Cursor still. | "I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to prove that a real person, over 18, birthday never shown, stands behind it before it could pay to get in?" |
| 0:15–0:40 | Click **Stranger**. Step 1 fails, REFUSED. | "Here's an agent with no badge. Herald turns it away at step one. No badge. Nobody has vouched for this agent. It wasn't even asked to pay." |
| 0:40–1:00 | Click **Revoked**. Steps 1, 2 pass, step 3 fails. Cut for two seconds to the revoke transaction on CCDExplorer. | "This one was registered, but its owner revoked it. That's on chain, so Herald sees it straight away. Refused." |
| 1:00–1:30 | Click **Borrowed badge**. Steps 1 to 8 pass (a real person does stand behind the badge), 402, paying, step 9 (payer) fails. | "Now the tricky one. This agent copied a real badge, so it passes every badge check. Then Herald asks it to pay, and it pays from its own wallet, not the one the badge's owner registered. Refused, and no money moved. A badge is public. Paying is the proof you hold it." |
| 1:30–2:15 | Click **Badged**. Checks tick down: registered, active, card hash matches, a real person, over 18, birthday never shown, stands behind it (Concordium ID). 402, pays 7 CCD for a 15-minute pass, ADMITTED, then a second request with the pass: no new payment. Point at "fee paid by you: 0 CCD" and the line "Paid 7 CCD; the fee Herald sponsored was 5.08 CCD (measured); this pass covers 50 articles." Click the CCDExplorer link and show the sponsored transfer. | "Last one, the real thing. It's in the Concordium Agent Registry, its card hashes to what's pinned on chain, and an Identity Provider vouched for the person who owns it. Herald asks for seven CCD, which buys a pass for up to fifty articles. The agent pays zero fees, Herald's sponsor covers them. Admitted. Here's the transaction, finalized." |
| 2:15–2:40 | `/` in the light theme. Scroll to "Put Herald in front of your API", then to the footer with Herald's own badge. | "If you run an API, this is all it takes: one call to check a badge, or let Herald hold the door and take the payment. And Herald has a badge of its own." |
| 2:40–2:55 | Stay on `/`, scroll to "What Herald never sees". | "To go live: the mainnet registry, prices in a euro or dollar stablecoin, and a middleware package. You never see who the person is. You just know someone is accountable." |
| 2:55–3:00 | Herald lockup on vellum, repo link under it. | (silence) |

Checklist before recording: all four visitor buttons say ready on `/door`, the sponsor and badged balances are shown, REPLAY is off, browser zoom 100%, notifications off.
