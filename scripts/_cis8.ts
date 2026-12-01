/** Shared by cis8-link and set-external-reference. Reads the throwaway Ethereum key file; never prints the private key. */
import { readFileSync } from "node:fs";
import { privateKeyToAccount } from "viem/accounts";
import { RegistryClient, driftCheck } from "../lib/registry";
import { fail } from "./_common";

export const CIS8_TOOLS = ["build_cis8_canonical_bytes", "build_cis8_register", "owner_of_key", "build_set_external_reference", "agent_by_external_reference"];
export const ETH_NAMESPACE = "eip155:1";
export const KEY_TYPE = "secp256k1-uncompressed";
export const SCHEME = "ethereum-personal-sign";

export interface EthKeyFile {
  privateKeyHex?: string;
  publicKeyUncompressedHex: string;
  address: string;
}

export function readEthKey(needPrivate: boolean): { account: ReturnType<typeof privateKeyToAccount> | null; publicKeyHex: string; address: string } {
  const p = process.env.HERALD_AGENT_ETH_KEY_FILE ?? fail("set HERALD_AGENT_ETH_KEY_FILE");
  const k = JSON.parse(readFileSync(p, "utf8")) as EthKeyFile;
  const pub = k.publicKeyUncompressedHex.toLowerCase().replace(/^0x/, "");
  if (!/^04[0-9a-f]{128}$/.test(pub)) fail("publicKeyUncompressedHex must be 65 bytes starting with 04");
  if (!needPrivate) return { account: null, publicKeyHex: pub, address: k.address };
  if (!k.privateKeyHex) fail("the key file has no privateKeyHex");
  const account = privateKeyToAccount(`0x${k.privateKeyHex.replace(/^0x/, "")}`);
  if (account.publicKey.slice(2).toLowerCase() !== pub) fail("the private key in the file doesn't match publicKeyUncompressedHex");
  if (account.address.toLowerCase() !== k.address.toLowerCase()) fail("the address in the file doesn't match the key");
  return { account, publicKeyHex: pub, address: account.address };
}

/** tools/list first: fail loudly if any CIS-8 tool we use is missing or changed shape. */
export async function cis8DriftCheck(reg: RegistryClient) {
  const tools = await reg.listTools();
  const r = driftCheck(tools);
  const ours = [...r.missing, ...r.changed.map((c) => c.tool)].filter((t) => CIS8_TOOLS.includes(t));
  if (ours.length) fail(`registry drift on CIS-8 tools: ${ours.join(", ")}. Not continuing.`);
  for (const t of CIS8_TOOLS) if (!tools.some((x) => x.name === t)) fail(`registry tool ${t} is missing`);
}
