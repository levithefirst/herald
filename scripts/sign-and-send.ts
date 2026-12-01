/**
 * Generic signer: takes a builder payload JSON (from out-payloads/ or a registry builder),
 * builds the Update tx to the registry contract, signs, submits, waits for finalization.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx scripts/sign-and-send.ts --file out-payloads/register-herald.json --role herald
 *   ... --dry-run   decodes and prints contract, entrypoint, energy without any key
 */
import { readFileSync } from "node:fs";
import { BuilderSchema } from "../lib/registry";
import { summarize } from "../lib/signing";
import { args, fail, need, requireTestnet, submitOrWrite } from "./_common";

async function main() {
  requireTestnet();
  const a = args();
  const file = need(a, "file", "builder payload JSON");
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const b = BuilderSchema.parse(raw.builder ?? raw);
  if (a["dry-run"] === "true") {
    const s = summarize(b);
    console.log("DRY RUN (no key read, nothing signed)");
    console.log(`  contract:   ${s.contract}`);
    console.log(`  entrypoint: ${s.entrypoint}  (receive name ${s.receiveName})`);
    console.log(`  max energy: ${s.maxEnergy}`);
    console.log(`  parameter:  ${s.parameterBytes} bytes`);
    console.log(`  sender:     ${s.sender ?? "(not set)"}`);
    return;
  }
  const role = need(a, "role", "herald | badged | revoked");
  await submitOrWrite(file.replace(/.*\//, "").replace(/\.json$/, "") + "-resend", role, b, "set the wallet export for this role", false);
}
main().catch(fail);
