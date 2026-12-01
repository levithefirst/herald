# Mainnet registry addresses, read 2026-11-27

Read-only: `contract_info` on the hosted registry MCP (https://agent-registry-mcp.concordium.com/mcp) over HTTPS, with `network: mainnet` and `network: testnet`. No key, no wallet, no transaction. Run by `pnpm read:mainnet-registry` at 2026-11-27T07:29:33.967Z.

| | Mainnet (read) | Expected (lib/network.ts, Concordium docs) | Testnet (read) |
|---|---|---|---|
| CIS-8004 Agent Registry | `<10082,0>` | `<10082,0>` | `<12802,0>` |
| CIS-8 External Key Registry | `<10081,0>` | `<10081,0>` | `<12801,0>` |
| CIS-8004 module | `0e57473715d1c2a364fa626b8783688db32b7fac9d0e2fc97043da91e1a7d3eb` | | `0e57473715d1c2a364fa626b8783688db32b7fac9d0e2fc97043da91e1a7d3eb` |
| CIS-8 module | `3236c12fade1b559935906df2e0e43a372234eac5d40599d6e6cb12cdd6b9afd` | | `3236c12fade1b559935906df2e0e43a372234eac5d40599d6e6cb12cdd6b9afd` |
| CIS-8004 admin | `3z9dkoTnLi2HEZvjnmKrMec2Gk2NKcEhdi4PugDWzP4GQtZiFa` | | `3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8` |
| Explorer | https://ccdscan.io | | https://testnet.ccdscan.io |

Result: **match**. The mainnet addresses are the ones in the docs, and both networks run the same module versions.

Herald still runs on testnet only. The mainnet profile in `lib/network.ts` is behind `HERALD_MAINNET_ENABLED`, which stays off, and `loadConfig` refuses to boot on mainnet in this build.
