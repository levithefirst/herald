# Hosted Agent Cards

Versioned, never edited in place. `index.json` points each agent at its current version.
Each file is served verbatim at `/cards/<file>` (static) and Herald's current card also at `/.well-known/agent-card.json`.
The on-chain `agent_uri` always points at a versioned `/cards/<name>-v<N>.json` URL, so the pinned hash never drifts.

Create a new version with `pnpm tsx scripts/build-card.ts` (see `docs/REGISTER.md`).
