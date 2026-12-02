/**
 * Concordium ID at door step 6: the badge owner proves "I am over 18" with a zero-knowledge
 * account-credential presentation (VerifiablePresentationV1). Herald never sees the birthday.
 *
 * Binding rules (all must hold):
 *  - the statement is dob in [18000101, cutoff] where cutoff <= today minus 18 years
 *  - the proof's credential (from the claim id DID) is a credential of the badge's on-chain owner account
 *  - the ResourceID context equals `badge:<this badge>`, ConnectionID equals `herald`
 *  - the Nonce is one Herald issued for this badge in the last 10 minutes and never used before
 *  - the BlockHash is a finalized block no older than 1 hour
 *  - verifyWithNode (cryptographic check against the chain) succeeds and the credential is active
 */
import { BlockHash, CredentialStatus, VerifiablePresentationV1 } from "@concordium/web-sdk";
import type { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";

export const CONNECTION_ID = "herald";
export const NONCE_TTL_MS = 10 * 60_000;
export const MAX_BLOCK_AGE_MS = 60 * 60_000;
export const ATTESTATION_TTL_MS = 30 * 24 * 60 * 60_000;

export function ymd(d: Date): string {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Latest birthday that is 18 or older today (UTC). */
export function adultCutoff(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()));
  return ymd(d);
}

export function ageStatement(now: Date) {
  // Concordium range statements are lower <= value < upper. Upper is the day after the cutoff,
  // so a birthday exactly 18 years ago today still passes.
  const cut = adultCutoff(now);
  const next = new Date(Date.UTC(Number(cut.slice(0, 4)), Number(cut.slice(4, 6)) - 1, Number(cut.slice(6, 8)) + 1));
  return [{ type: "AttributeInRange" as const, attributeTag: "dob" as const, lower: "18000101", upper: ymd(next) }];
}

export function resourceId(badge: string) {
  return `badge:${badge}`;
}

/** What /api/id/challenge returns. The prover rebuilds the same context with createSimpleContext. */
export function buildRequest(badge: string, nonceHex: string, now: Date) {
  return {
    network: "Testnet" as const,
    connectionId: CONNECTION_ID,
    resourceId: resourceId(badge),
    nonce: nonceHex,
    requested: ["BlockHash"] as const,
    statement: ageStatement(now),
    expiresAt: new Date(now.getTime() + NONCE_TTL_MS).toISOString(),
    say: "Prove that a real person, over 18, birthday never shown, stands behind this badge. Nothing personal is revealed.",
  };
}

export interface ParsedPresentation {
  nonceHex: string | null;
  connectionId: string | null;
  resourceId: string | null;
  blockHash: string | null;
  credentials: { credId: string | null; issuer: string; statement: { type: string; attributeTag?: string; lower?: string; upper?: string }[] }[];
}

/** Parses a presentation JSON with the SDK (throws on malformed input) and pulls out what binding needs. */
export function parsePresentation(json: unknown): { vp: VerifiablePresentationV1.Type; parsed: ParsedPresentation } {
  const vp = VerifiablePresentationV1.fromJSON(json as VerifiablePresentationV1.JSON);
  const j = vp.toJSON() as unknown as {
    presentationContext: { given: { label: string; context: unknown }[]; requested: { label: string; context: unknown }[] };
    verifiableCredential: { issuer: string; credentialSubject: { id?: string; statement: ParsedPresentation["credentials"][number]["statement"] } }[];
  };
  const all = [...j.presentationContext.given, ...j.presentationContext.requested];
  const get = (l: string) => {
    const c = all.find((g) => g.label === l)?.context;
    return c === undefined || c === null ? null : typeof c === "string" ? c : String(c);
  };
  return {
    vp,
    parsed: {
      nonceHex: get("Nonce"),
      connectionId: get("ConnectionID"),
      resourceId: get("ResourceID"),
      blockHash: get("BlockHash"),
      credentials: j.verifiableCredential.map((vc) => ({
        credId: vc.credentialSubject.id?.match(/:cred:([0-9a-f]{96})$/)?.[1] ?? null,
        issuer: vc.issuer,
        statement: vc.credentialSubject.statement,
      })),
    },
  };
}

export interface BindingInput {
  parsed: ParsedPresentation;
  badge: string;
  now: Date;
  /** The nonce Herald issued for this badge, or null if none/unknown. */
  issued: { nonceHex: string; issuedAt: number; usedAt: number | null } | null;
  /** Credential ids (hex) of the badge's current on-chain owner account. */
  ownerCredIds: string[];
  /** Block info for the presentation's BlockHash, or null if the chain doesn't know it. */
  block: { finalized: boolean; slotTime: Date } | null;
}

export type BindingFailure = "no_account_credential" | "wrong_statement" | "wrong_resource" | "wrong_connection" | "unknown_nonce" | "nonce_expired" | "nonce_reused" | "cred_not_owner" | "block_unknown" | "block_not_final" | "block_stale";

export const BINDING_MESSAGES: Record<BindingFailure, string> = {
  no_account_credential: "The proof must come from one account credential.",
  wrong_statement: "The proof isn't the Concordium ID statement Herald asks for, so it doesn't show that a real person, over 18, birthday never shown, stands behind the badge.",
  wrong_resource: "The proof was made for a different badge.",
  wrong_connection: "The proof was made for a different service.",
  unknown_nonce: "Herald didn't issue this challenge.",
  nonce_expired: "The challenge expired. Ask for a new one.",
  nonce_reused: "That challenge was already used.",
  cred_not_owner: "The proof came from an account that doesn't own this badge.",
  block_unknown: "The proof names a block the chain doesn't know.",
  block_not_final: "The proof names a block that isn't finalized.",
  block_stale: "The proof is anchored to a block more than an hour old.",
};

/** Pure binding checks. Returns every failure, empty when the proof is bound to this badge and owner. */
export function checkBinding(i: BindingInput): BindingFailure[] {
  const f: BindingFailure[] = [];
  const creds = i.parsed.credentials;
  if (creds.length !== 1 || !creds[0]!.credId) f.push("no_account_credential");
  const cutoff = adultCutoff(i.now);
  const ok = creds[0]?.statement.some(
    (s) => s.type === "AttributeInRange" && s.attributeTag === "dob" && typeof s.upper === "string" && /^\d{8}$/.test(s.upper) && s.upper <= ageStatement(i.now)[0]!.upper && (s.lower ?? "0") <= cutoff,
  );
  if (!ok) f.push("wrong_statement");
  if (i.parsed.resourceId !== resourceId(i.badge)) f.push("wrong_resource");
  if (i.parsed.connectionId !== CONNECTION_ID) f.push("wrong_connection");
  if (!i.issued || i.issued.nonceHex !== i.parsed.nonceHex) f.push("unknown_nonce");
  else {
    if (i.issued.usedAt !== null) f.push("nonce_reused");
    if (i.now.getTime() - i.issued.issuedAt > NONCE_TTL_MS) f.push("nonce_expired");
  }
  const cred = creds[0]?.credId?.toLowerCase();
  if (cred && !i.ownerCredIds.map((c) => c.toLowerCase()).includes(cred)) f.push("cred_not_owner");
  if (!i.block) f.push("block_unknown");
  else {
    if (!i.block.finalized) f.push("block_not_final");
    if (i.now.getTime() - i.block.slotTime.getTime() > MAX_BLOCK_AGE_MS) f.push("block_stale");
  }
  return f;
}

/** The statement as a short public string, e.g. "dob<=20081126". */
export function statementLabel(parsed: ParsedPresentation): string {
  const s = parsed.credentials[0]?.statement.find((x) => x.attributeTag === "dob");
  if (!s?.upper) return "dob";
  const u = s.upper;
  const prev = new Date(Date.UTC(Number(u.slice(0, 4)), Number(u.slice(4, 6)) - 1, Number(u.slice(6, 8)) - 1));
  return `dob<=${ymd(prev)}`;
}

/** Owner account's credential ids from chain (normal: credId, initial: regId). */
export async function ownerCredentialIds(grpc: ConcordiumGRPCNodeClient, owner: string): Promise<string[]> {
  const { AccountAddress } = await import("@concordium/web-sdk");
  const info = await grpc.getAccountInfo(AccountAddress.fromBase58(owner));
  return Object.values(info.accountCredentials ?? {})
    .map((c) => {
      const v = (c as { value?: { contents?: { credId?: string; regId?: string } } }).value?.contents;
      return v?.credId ?? v?.regId ?? null;
    })
    .filter((x): x is string => !!x);
}

export async function blockFacts(grpc: ConcordiumGRPCNodeClient, hash: string) {
  try {
    const b = await grpc.getBlockInfo(BlockHash.fromHexString(hash));
    return { finalized: b.finalized, slotTime: b.blockSlotTime };
  } catch {
    return null;
  }
}

/** Cryptographic verification against the chain (Vercel only: needs gRPC). */
export async function verifyOnChain(vp: VerifiablePresentationV1.Type, grpc: ConcordiumGRPCNodeClient): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const r = await VerifiablePresentationV1.verifyWithNode(vp, grpc, "Testnet");
    if (r.type !== "success") return { ok: false, error: r.error.message.slice(0, 200) };
    const bad = r.result.credentialsStatus.find((s) => s !== CredentialStatus.Active);
    if (bad !== undefined) return { ok: false, error: `credential status ${CredentialStatus[bad] ?? bad}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "verification failed" };
  }
}
