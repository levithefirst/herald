# Herald test log

How each acceptance check is run, and its latest result. Newest milestone at the bottom.

## M0 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Install | `pnpm i` | green |
| Typecheck | `pnpm typecheck` | green |
| Lint | `pnpm lint` | green |
| Unit tests | `pnpm test` | green (config refuses mainnet, secret scanner rules) |
| Build | `pnpm build` | green |
| Secrets | `pnpm check:secrets` | green |
| Brand | `pnpm brand:check` | green (all 10 files derived from levithefirst's `herald-logo.png`) |

## M1 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| Live contract_info | `pnpm tsx scripts/mcp.ts contract_info` | `CIS-8004 registry <12802,0>, CIS-8 <12801,0>` |
| Live tools/list drift | `pnpm tsx scripts/mcp.ts tools` | 41 tools, drift check OK |
| Refusal reasons on fixtures | `pnpm test` (`test/badge.test.ts`) | every reason covered: no badge, not a badge, untrusted registry, wrong chain, no agent (200 and 404), revoked (200 and 409), registry down, card swapped, own re-hash mismatch, card unreadable, no identity, chain skip |
| Live `/api/check/JyP9TtQC3HCNrTYR3sc2T` | `curl localhost:3200/api/check/...` on `next dev` | `403 refused`, step 4 "The agent's card was changed after it was registered." |
| Live `/api/check/JyP9YSCVSSoVnymrwPth6` (someone else's valid agent) | same | `200 pass`, steps 1 to 5 pass, step 6 `skip` (sandbox has no gRPC) |
| Live revoked `JyP9U6SVHZgayqA5XfHfA` | same | `403`, step 3 "revoked by its owner" |
| Live untrusted `KLLYYkKhESVcDPjy7nGZh` (contract 9999) | same | `403`, step 2 "registry I don't trust" |
