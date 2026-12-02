---
title: Proving a person is there without learning who
date: 2026-11-26
summary: Door step 7 now needs a zero-knowledge Concordium ID proof that a real person, over 18, birthday never shown, stands behind the badge.
---
For a while, Herald's person step said "a person stands behind it" because the owner account came from an identity an Identity Provider checked. That's true on Concordium, but it was weak. I was reading a name off the account and calling it identity.

Now the owner has to prove something. With Concordium ID, the holder of an account credential can make a zero-knowledge presentation: a proof that an attribute meets a condition without revealing the attribute. Herald asks for one statement, a standard Concordium ID check on the account's identity, and learns nothing else: not the name, not the birthday, not the country. What it gets is that a real person, over 18, birthday never shown, stands behind the badge.

The proof is bound to the badge, or it would be just as copyable as the badge itself. Herald issues a single-use nonce for that badge, valid for ten minutes. The presentation must carry that nonce, the badge as its resource id, Herald as the connection id, and a recent finalized block hash. The credential inside the proof must be one of the credentials on the badge owner's account. Then Herald verifies the whole thing against the chain.

If all of that holds, Herald stores an attestation for thirty days. If the badge changes hands, the attestation stops counting. Anyone can fetch the stored proof and have Herald re-verify it live.

Building the proof headless took about 0.7 seconds and came out at about 3.1 kilobytes. It runs from the identity seed on the operator's machine, no browser extension involved.

This is the part that makes Herald more than a payment gate. The borrowed badge still passes the person step, because its real owner did prove a real person stands behind it, and still fails at the payer step, because whoever is holding the badge can't pay from the owner's wallet. Proof of a person, plus proof of possession.
