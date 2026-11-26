# Decisions and differences from the brief

Where the live service disagreed with the brief, I trusted the live service. Checked on Thu 26 Nov 2026.

## Registry service

1. **Builder tools do not return `{ hex, schema_json }`.** `build_register` (and the other `build_*` tools) return
   `{ network, contract_address, receive_name, parameter_json, parameter_hex, suggested_energy, sender }`.
   `receive_name` is `CIS-8004.register` etc. `scripts/sign-and-send.ts` builds the `Update` transaction from
   `contract_address` + `receive_name` + `parameter_hex` and uses `suggested_energy` as the max execution energy.
2. **"No agent" is a 200, not a 404.** `/v1/check-badge/<unminted token>` answers `200` with
   `checks.on_chain_agent_found: false` and `on_chain: null`. Herald treats both that and a `404` as "No agent with this badge."
3. **"Revoked" is a 200, not a 409.** A revoked agent answers `200` with `on_chain.status: "Revoked"` and
   `checks.status_active: false`. Herald treats both that and a `409` as "revoked by its owner."
4. **Untrusted registry.** The service itself answers `checks.contract_is_registry: false` for a token in another contract.
   Herald refuses at step 2 before calling the service, using its own allow-list (`TRUSTED_REGISTRIES`).
5. **`parse_token_address` rejects the CAIP-19 form.** Herald parses badges locally with
   `tokenAddressFromBase58` from `@concordium/web-sdk` and strips the `ccd:<chain>/cis-2:` prefix itself.
6. **`build_agent_card` returns an A2A card without the ERC-8004 fields** (`type`, `services`, `x402Support`,
   `registrations`). `scripts/build-card.ts` adds those fields, keeps the badge in `capabilities.extensions[]`,
   then hashes the final bytes itself. The registry's hash is only used for the plain card.
7. **`/v1/check-badge/<account>` reports `network: mainnet`** for an account address. Herald never calls it with an account.

## Sandbox

8. **gRPC on port 20000 is not reachable from the Claude cloud sandbox** (TLS reset through the egress proxy).
   Every gRPC path (identity, facilitator, signing scripts, `/api/health` block height) is unit-tested with recorded
   fixtures and fakes, and runs live on Vercel (Node runtime) and on Grok Bot's box. `/api/admin/selftest` runs the
   gRPC checks inside the deployment.

## Door behaviour

9. **Step 6 "skip" does not block admission.** If gRPC is unreachable the IdP name can't be read, so step 6 is a visible
   `skip`, never a `pass`. Admission still needs a settled payment, and settlement needs the same gRPC node, so in practice
   a chain outage closes the door at step 9 anyway.
10. **Step 4 re-hash is fail-closed.** If Herald can't fetch the card itself, it refuses ("I couldn't read the agent's card
    to check it myself") even when the registry says the hash matches. Card URLs must be `https` and public.
11. **Registry down = door shut.** Any registry error other than 400/404/409 refuses with
    "I couldn't reach the Agent Registry, so I'm keeping the door shut."
