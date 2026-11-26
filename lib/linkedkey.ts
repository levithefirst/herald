/**
 * Door step "Linked key": the agent says it also runs elsewhere (an Ethereum address) through a CIS-8 external
 * reference on its CIS-8004 record. Herald checks the CIS-8 registration on chain: it must exist, be active, sit in
 * the trusted CIS-8 registry, and belong to the badge's owner or agentWallet. CIS-8 registration itself requires a
 * signature by the external key over canonical bytes, so the link is signature-checked on chain.
 */
import { publicKeyToAddress } from "viem/utils";
import { secp256k1 } from "@noble/curves/secp256k1";
import { TESTNET_CIS8 } from "./config";
import type { Cis8Registration, ExternalReference } from "./registry";

export type LinkedKeyResult =
  | { status: "pass"; linked: false }
  | { status: "pass"; linked: true; address: string | null; namespace: string; keyType: string; boundTo: "owner" | "agentWallet" }
  | { status: "fail"; reason: string; why: string };

export const LINKED_MESSAGES = {
  untrusted: "The agent's linked key is in a key registry I don't trust.",
  gone: "The agent's linked key isn't registered on chain any more.",
  revoked: "The agent's linked key registration was revoked.",
  otherAccount: "The agent's linked key belongs to a different Concordium account.",
  unreadable: "I couldn't read the agent's linked key from the chain.",
} as const;

/** Ethereum address for a secp256k1 public key (compressed or uncompressed), or null if it isn't one. */
export function ethAddress(publicKeyHex: string): string | null {
  try {
    const hex = publicKeyHex.toLowerCase().replace(/^0x/, "");
    const uncompressed = hex.length === 130 && hex.startsWith("04") ? hex : secp256k1.ProjectivePoint.fromHex(hex).toHex(false);
    return publicKeyToAddress(`0x${uncompressed}`);
  } catch {
    return null;
  }
}

export function shortAddress(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export async function checkLinkedKey(
  ref: ExternalReference | null | undefined,
  who: { owner: string; agentWallet: string | null },
  ownerOfKey: (key: NonNullable<ExternalReference["key"]>) => Promise<Cis8Registration | null>,
): Promise<LinkedKeyResult> {
  if (!ref) return { status: "pass", linked: false };
  if (ref.kind !== "Cis8" || !ref.key || BigInt(ref.contract_address.index) !== TESTNET_CIS8.index || BigInt(ref.contract_address.subindex) !== TESTNET_CIS8.subindex) {
    return { status: "fail", reason: LINKED_MESSAGES.untrusted, why: "untrusted_registry" };
  }
  let reg: Cis8Registration | null;
  try {
    reg = await ownerOfKey(ref.key);
  } catch {
    return { status: "fail", reason: LINKED_MESSAGES.unreadable, why: "unreadable" };
  }
  if (!reg) return { status: "fail", reason: LINKED_MESSAGES.gone, why: "not_registered" };
  if (reg.status !== "Active") return { status: "fail", reason: LINKED_MESSAGES.revoked, why: "revoked" };
  const boundTo = reg.owner === who.owner ? "owner" : who.agentWallet && reg.owner === who.agentWallet ? "agentWallet" : null;
  if (!boundTo) return { status: "fail", reason: LINKED_MESSAGES.otherAccount, why: "account_mismatch" };
  return {
    status: "pass",
    linked: true,
    address: ref.key.namespace.startsWith("eip155:") ? ethAddress(ref.key.public_key_hex) : null,
    namespace: ref.key.namespace,
    keyType: ref.key.key_type,
    boundTo,
  };
}
