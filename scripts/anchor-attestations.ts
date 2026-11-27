/**
 * Backfills the on-chain anchor for every Concordium ID attestation that has none: one RegisterData tx per row,
 * from the facilitator sponsor account, carrying herald:attest:v1:<badge>:<sha256 of the presentation>.
 * gRPC-free: submits through the testnet wallet-proxy.
 *
 *   CONCORDIUM_NETWORK=testnet CONCORDIUM_SUBMIT_VIA=wallet-proxy DATABASE_URL=... \
 *     FACILITATOR_SPONSOR_WALLET_EXPORT=/workspace/herald-secrets/... pnpm anchor:attestations [-- --dry-run true]
 *
 * Prints only: badge, payload bytes, tx hash and explorer link. Never prints key material.
 */
import { anchorAttestation, anchorData, anchorText } from "../lib/anchor";
import { idStore } from "../lib/idstore";
import { loadWallet } from "../lib/wallet";
import { sendRegisterData } from "../lib/signing";
import { explorerTx } from "../lib/explorer";
import { args, fail, requireTestnet } from "./_common";

async function main() {
  requireTestnet();
  process.env.CONCORDIUM_SUBMIT_VIA ??= "wallet-proxy";
  const a = args();
  const dry = a["dry-run"] === "true";
  if (!process.env.DATABASE_URL) fail("set DATABASE_URL (the attestations live in Neon)");
  const rows = await idStore().listUnanchored();
  console.log(`${rows.length} attestation(s) without an anchor`);
  const wallet = dry ? undefined : (loadWallet("FACILITATOR_SPONSOR") ?? fail("set FACILITATOR_SPONSOR_WALLET_EXPORT"));
  let pending = 0;
  for (const row of rows) {
    const bytes = anchorData(row.badge, row.presentation).length;
    if (dry || !wallet) {
      console.log(`would anchor ${row.badge} (${bytes} bytes): ${anchorText(row.badge, row.presentation)}`);
      continue;
    }
    const r = await anchorAttestation(row, {
      send: async (data) => {
        const s = await sendRegisterData(data, wallet);
        return { txHash: s.txHash, outcome: s.outcome };
      },
      save: (b, verifiedAt, tx) => idStore().setAnchor(b, verifiedAt, tx),
    });
    if (r.status === "anchored") console.log(`anchored ${row.badge} (${bytes} bytes) tx=${r.txHash} ${explorerTx(r.txHash).ccdexplorer}`);
    else {
      pending++;
      console.log(`pending ${row.badge}: ${r.reason}`);
    }
  }
  // A row that stays pending is reported, not fatal: the door re-tries on the next re-check.
  console.log(pending ? `${pending} still pending` : "done");
}

main().catch(fail);
