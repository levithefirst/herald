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
