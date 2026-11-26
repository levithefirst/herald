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

## M2 (26 Nov 2026)

| Check | Command | Result |
|---|---|---|
| sign-and-send dry run, no key | `CONCORDIUM_NETWORK=testnet pnpm tsx scripts/sign-and-send.ts --file <recorded build_register> --dry-run` | contract `<12802,0>`, entrypoint `register`, max energy 30000, parameter 78 bytes |
| Scripts refuse non-testnet | `pnpm tsx scripts/sign-and-send.ts …` without `CONCORDIUM_NETWORK` | exit 2, "Refusing to run" |
| Update tx builds + signs with a throwaway key (not sent) | `pnpm test` (`test/signing.test.ts`) | green; mainnet payloads and other contracts refused |
| Card is ERC-8004 + A2A, badge only in extensions, no trailing newline | `pnpm test` (`test/card.test.ts`) | green |
| Served bytes == file bytes | CI-only sample card, `next start`, `pnpm tsx scripts/verify-served-cards.ts http://localhost:3100` | `/cards/ci-sample-v0.json` and `/.well-known/agent-card.json` both hash `a509fd57…` = file |
| Live registration | Grok Bot, `docs/REGISTER.md` | waiting on accounts |
