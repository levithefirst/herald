# Grok Bot run after FIX_PROMPT, Thu 26 Nov 2026, 8:40–9:00 PM WAT (testnet)

Submits via wallet-proxy from the box. Public data only.

## agent-llm registration
```
FINALIZED tx ae291b5d807b1db3b7796f7b01db8420e8d66964616da137671b303d8855342a
token_id: 1530
badge:    JyP9Yc3ppgHrG6uzTNRAd
FINALIZED tx e202322b197dab372226b8e117873ab50da75e5d7c1e06d307304d152c86c5df
check_badge JyP9Yc3ppgHrG6uzTNRAd: badge_valid=true, issues=0
```
## CIS-8 link
```
cis8.log:FINALIZED tx 7eb9b6620e6e60d5e71ece5bb6982960a4c5cc198499baea4e62b47c2ad49a4f
cis8.log:cis8 linked 0x45108612CDE210a3f6aF973a2B9BC0200EA003fB → 4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ tx 7eb9b6620e6e60d5e71ece5bb6982960a4c5cc198499baea4e62b47c2ad49a4f
extref.log:FINALIZED tx e25c1c9f7dc693a06bddb07b97cea924a852f08d0134410a3ff2efe9381ac0be
extref.log:external_reference set on token 1530: Cis8 0x45108612cde210a3f6af973a2b9bc0200ea003fb
```
## Concordium ID attestations
```
attested badge=JyP9YVUwEXJHHMVD1FZNJ owner=4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn statement=dob<=20081126 block=302671e7445244dfa9f86444ab72c911a36709454631f7c485295a8f1aa4bc7c reverified=true
attested badge=JyP9YWaRAYoD7Uj4rKAsi owner=34ULL1g7DW7fEneaGv9D3Rvyv3G8CKeaG5GQ3A8zKtTuwSeTou statement=dob<=20081126 block=ef232c3a36c020ef19e8ee084cdb9caba1f904d864077eb0185d7d2180596673 reverified=true
attested badge=JyP9Yc3ppgHrG6uzTNRAd owner=4exgFq6kbBFSt8Rf2d7V8NA7twJQVzKumYD1Vxuss3v3rgjuXJ statement=dob<=20081126 block=b2fc526b081503dc6a250cb7bc98aa24aa01e04de6bbd8f9626e4988270b08e5 reverified=true
```
## Re-pin onto https://useherald.vercel.app
```
Transaction: CIS-8004.setAgentURI on <12802,0> (testnet), max energy 30000, parameter 96 bytes, sender 34ULL1g7DW7fEneaGv9D3Rvyv3G8CKeaG5GQ3A8zKtTuwSeTou
FINALIZED tx 23e7904f2f97f283ad29faee6b026bf37f542603e23637b052d4808bf01c03b9
Transaction: CIS-8004.setAgentURI on <12802,0> (testnet), max energy 30000, parameter 104 bytes, sender 4o35tLLKAKios7Cvxh5NDw9QDq8Qi6YVNHsxLsnqwLBCBy2iNn
FINALIZED tx 8406489744e8bc1cc301d34ea5aad6238c88b212aa78f047e62eb8f39dfb66a4
Transaction: CIS-8004.setAgentURI on <12802,0> (testnet), max energy 30000, parameter 105 bytes, sender 4qcUdUGXFWzzWAjtQ4JPxcFptp5XUhcx24XJSkbAd6aPFsQ2s1
REJECTED tx aa3f09501ea20383f6cbdb0b59e215b96660db7def579955498b0120aecd4010
  reject reason: "Failed contract receive invocation due to contract logic with reason -7202"
```
Revoked token 1523: the registry refuses updates on a revoked token (reason -7202), as expected. Its agent_uri stays on the old branch alias. `repin:all` exited 1 on that rejection instead of recording it and carrying on; agent-llm was already pinned on the new base in registration, so nothing was missed.

check_badge after re-pin: herald JyP9YWaRAYoD7Uj4rKAsi valid, 0 issues (herald-v3); visitor-badged JyP9YVUwEXJHHMVD1FZNJ valid, 0 issues (visitor-badged-v3); agent-llm JyP9Yc3ppgHrG6uzTNRAd valid, 0 issues (agent-llm-v2); revoked JyP9YUPTJVoMTEFUo5pVZ Revoked.
