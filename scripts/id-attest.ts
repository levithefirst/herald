/**
 * Proves with Concordium ID that the person behind a badge's owner account is over 18, without revealing the
 * birthday, and posts the proof to Herald. Runs on the operator box; no gRPC needed.
 *
 *   CONCORDIUM_NETWORK=testnet HERALD_ID_SEED_FILE=... HERALD_ID_OBJECT_FILE=... \
 *     pnpm id:attest -- --base $BASE --badge JyP9YVUwEXJHHMVD1FZNJ --cred-index 3 [--role badged]
 *
 * Env: HERALD_ID_SEED_FILE (seed phrase or hex seed), HERALD_ID_OBJECT_FILE (identity object JSON),
 *      HERALD_ID_IP_INDEX (default 0), HERALD_ID_INDEX (identity index, default 0).
 * Prints only: attested badge=… owner=… block=… reverified=true. Never prints the seed, values or randomness.
 */
import { readFileSync } from "node:fs";
import {
  AttributesKeys,
  BlockHash,
  ConcordiumHdWallet,
  CredentialRegistrationId,
  VerifiablePresentationV1,
  VerificationRequestV1,
} from "@concordium/web-sdk";
import { args, fail, need, registryClient, requireTestnet } from "./_common";

const WALLET_PROXY = process.env.CONCORDIUM_WALLET_PROXY_URL || "https://wallet-proxy.testnet.concordium.com";

function readSeed(): ConcordiumHdWallet {
  const p = process.env.HERALD_ID_SEED_FILE ?? fail("set HERALD_ID_SEED_FILE");
  const raw = readFileSync(p, "utf8").trim();
  if (/^[0-9a-f]{128}$/i.test(raw)) return ConcordiumHdWallet.fromHex(raw, "Testnet");
  if (raw.split(/\s+/).length >= 12) return ConcordiumHdWallet.fromSeedPhrase(raw.split(/\s+/).join(" "), "Testnet");
  fail("HERALD_ID_SEED_FILE is neither a 64-byte hex seed nor a seed phrase");
}

function readAttributes(): Record<string, string> {
  const p = process.env.HERALD_ID_OBJECT_FILE ?? fail("set HERALD_ID_OBJECT_FILE");
  const o = JSON.parse(readFileSync(p, "utf8"));
  const list = o?.value?.attributeList ?? o?.attributeList ?? o?.identityObject?.attributeList ?? o?.identityObject?.value?.attributeList;
  const chosen = list?.chosenAttributes;
  if (!chosen || typeof chosen !== "object") fail("identity object has no attributeList.chosenAttributes");
  return chosen as Record<string, string>;
}

async function main() {
  requireTestnet();
  const a = args();
  const base = need(a, "base", "Herald URL").replace(/\/$/, "");
  const badge = need(a, "badge", "badge to prove for");
  const credIndex = Number(need(a, "cred-index", "credential index of the badge owner's account"));
  const ipIndex = Number(process.env.HERALD_ID_IP_INDEX ?? 0);
  const identityIndex = Number(process.env.HERALD_ID_INDEX ?? 0);

  const ch = await fetch(`${base}/api/id/challenge`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge }) });
  const chj = (await ch.json()) as { nonce?: string; request?: { connectionId: string; resourceId: string; statement: unknown[] }; message?: string };
  if (!ch.ok || !chj.nonce || !chj.request) fail(`challenge refused (${ch.status}): ${chj.message ?? "unknown"}`);

  const global = ((await (await fetch(`${WALLET_PROXY}/v0/global`)).json()) as { value: Parameters<ConcordiumHdWallet["getCredentialId"]>[3] & Record<string, unknown> }).value;
  const ns = (await registryClient().networkStatus()) as { latest_block_hash: string };

  const hd = readSeed();
  const values = readAttributes();
  const credId = hd.getCredentialId(ipIndex, identityIndex, credIndex, global).toString("hex");
  const randomness = Object.fromEntries(
    Object.keys(values).map((k) => [k, hd.getAttributeCommitmentRandomness(ipIndex, identityIndex, credIndex, AttributesKeys[k as keyof typeof AttributesKeys]).toString("hex")]),
  );
  const claims = VerifiablePresentationV1.createAccountClaims("Testnet", CredentialRegistrationId.fromHexString(credId), ipIndex, chj.request.statement as never);
  const reqCtx = VerificationRequestV1.createSimpleContext(Buffer.from(chj.nonce, "hex"), chj.request.connectionId, chj.request.resourceId);
  const ctx = VerifiablePresentationV1.createContext(reqCtx, [{ label: "BlockHash", context: BlockHash.fromHexString(ns.latest_block_hash) }]);
  const vp = VerifiablePresentationV1.create({ context: ctx, subjectClaims: [claims] }, [{ type: "account", issuer: ipIndex, values, randomness } as never], global as never);

  // The block must be finalized before Herald checks it; testnet finalizes in a few seconds.
  await new Promise((r) => setTimeout(r, 6000));
  const at = await fetch(`${base}/api/id/attest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ badge, presentation: vp.toJSON() }) });
  const atj = (await at.json()) as { attested?: boolean; statement?: string; blockHash?: string; reverified?: boolean; message?: string };
  if (!at.ok || !atj.attested) fail(`attest refused (${at.status}): ${atj.message ?? "unknown"}`);
  const check = await (await fetch(`${base}/api/id/attestation/${badge}`)).json().catch(() => ({}));
  const owner = (await registryClient().checkBadge(badge)).on_chain?.owner_account ?? "?";
  console.log(`attested badge=${badge} owner=${owner} statement=${atj.statement} block=${atj.blockHash} reverified=${(check as { reverified?: boolean }).reverified ?? atj.reverified}`);
}
main().catch(fail);
