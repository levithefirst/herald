/**
 * The Concordium Browser Wallet's proof format (legacy web3-id VerifiablePresentation), as returned by
 * `requestVerifiablePresentation(challenge, statements)` from @concordium/browser-wallet-api-helpers.
 *
 * It has no ResourceID or BlockHash, only a 32-byte challenge. Herald binds the badge by deriving the
 * challenge as sha256(nonce || "badge:" || badge), with a nonce Herald issued for this badge and never used.
 * Freshness comes from the 10-minute nonce. The credential DID's credId must be on the badge owner's account.
 */
import { createHash } from "node:crypto";
import { CIS4, VerifiablePresentation, type CredentialStatements } from "@concordium/web-sdk";
import type { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { adultCutoff, ageStatement, NONCE_TTL_MS, resourceId, type ParsedPresentation } from "./idproof";

export type AttestFormat = "web3id-v0" | "vp-v1";

export function isLegacyPresentation(json: unknown): boolean {
  const j = json as { type?: unknown; presentationContext?: unknown } | null;
  return !!j && j.type === "VerifiablePresentation" && typeof j.presentationContext === "string";
}

/** The wallet challenge: hex sha256 of the nonce bytes followed by "badge:<badge>". */
export function walletChallenge(nonceHex: string, badge: string): string {
  return createHash("sha256").update(Buffer.from(nonceHex, "hex")).update(Buffer.from(resourceId(badge), "utf8")).digest("hex");
}

/** The statements the wallet is asked to prove: one account credential, birthday at least 18 years ago. */
export function walletStatements(now: Date, issuers: number[]): CredentialStatements {
  return [{ idQualifier: { type: "cred", issuers }, statement: ageStatement(now) }] as unknown as CredentialStatements;
}

export interface ParsedLegacy {
  challenge: string;
  credentials: ParsedPresentation["credentials"];
}

/** Parses with the SDK (throws on malformed input) and pulls out what binding needs. */
export function parseLegacy(json: unknown): { vp: VerifiablePresentation; parsed: ParsedLegacy } {
  if (!isLegacyPresentation(json)) throw new Error("not a legacy presentation");
  const vp = VerifiablePresentation.fromString(JSON.stringify(json));
  const creds = vp.verifiableCredential as unknown as { issuer: string; credentialSubject: { id?: string; statement?: ParsedPresentation["credentials"][number]["statement"] } }[];
  return {
    vp,
    parsed: {
      challenge: vp.presentationContext.toLowerCase(),
      credentials: creds.map((vc) => ({
        credId: vc.credentialSubject.id?.match(/^did:ccd:testnet:cred:([0-9a-f]{96})$/)?.[1] ?? null,
        issuer: vc.issuer,
        statement: vc.credentialSubject.statement ?? [],
      })),
    },
  };
}

export type LegacyFailure = "no_account_credential" | "wrong_statement" | "wrong_challenge" | "unknown_nonce" | "nonce_expired" | "nonce_reused" | "cred_not_owner";

export interface LegacyBindingInput {
  parsed: ParsedLegacy;
  badge: string;
  now: Date;
  /** The nonce the prover says it used. */
  nonceHex: string | null;
  /** The nonce Herald issued for this badge, or null if none/unknown. */
  issued: { nonceHex: string; issuedAt: number; usedAt: number | null } | null;
  ownerCredIds: string[];
}

/** Pure binding checks for the wallet format. Empty when the proof is bound to this badge, nonce and owner. */
export function checkLegacyBinding(i: LegacyBindingInput): LegacyFailure[] {
  const f: LegacyFailure[] = [];
  const creds = i.parsed.credentials;
  if (creds.length !== 1 || !creds[0]!.credId) f.push("no_account_credential");
  const cutoff = adultCutoff(i.now);
  const ok = creds[0]?.statement.some(
    (s) => s.type === "AttributeInRange" && s.attributeTag === "dob" && typeof s.upper === "string" && /^\d{8}$/.test(s.upper) && s.upper <= ageStatement(i.now)[0]!.upper && (s.lower ?? "0") <= cutoff,
  );
  if (!ok) f.push("wrong_statement");
  if (!i.nonceHex || !i.issued || i.issued.nonceHex !== i.nonceHex) f.push("unknown_nonce");
  else {
    if (i.issued.usedAt !== null) f.push("nonce_reused");
    if (i.now.getTime() - i.issued.issuedAt > NONCE_TTL_MS) f.push("nonce_expired");
  }
  if (!i.nonceHex || !/^[0-9a-f]{64}$/i.test(i.nonceHex) || walletChallenge(i.nonceHex, i.badge) !== i.parsed.challenge) f.push("wrong_challenge");
  const cred = creds[0]?.credId?.toLowerCase();
  if (cred && !i.ownerCredIds.map((c) => c.toLowerCase()).includes(cred)) f.push("cred_not_owner");
  return f;
}

/**
 * Cryptographic check against the chain (Vercel only: needs gRPC): public data for the credential at the last
 * finalized block, then verifyPresentation. Returns the block it was checked at.
 */
export async function verifyLegacyOnChain(vp: VerifiablePresentation, grpc: ConcordiumGRPCNodeClient): Promise<{ ok: true; blockHash: string } | { ok: false; error: string }> {
  try {
    const { verifyPresentation, getPublicData } = await import("@concordium/web-sdk");
    const block = (await grpc.getConsensusStatus()).lastFinalizedBlock;
    const pub = await getPublicData(grpc, "Testnet", vp, block);
    const bad = pub.find((p) => p.status !== CIS4.CredentialStatus.Active);
    if (bad) return { ok: false, error: `credential status ${CIS4.CredentialStatus[bad.status] ?? bad.status}` };
    const global = await grpc.getCryptographicParameters(block);
    const req = verifyPresentation(vp, global, pub.map((p) => p.inputs));
    if (String(req.challenge).toLowerCase() !== vp.presentationContext.toLowerCase()) return { ok: false, error: "challenge mismatch" };
    return { ok: true, blockHash: block.toString() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "verification failed" };
  }
}
