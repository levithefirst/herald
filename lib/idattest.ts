/** Challenge and attest flows for /api/id/*. Dependencies are injected so every binding failure is unit-tested. */
import { attestationExpiry, type Attestation, type IdStore } from "./idstore";
import { BINDING_MESSAGES, buildRequest, checkBinding, parsePresentation, statementLabel, type BindingFailure } from "./idproof";
import type { VerifiablePresentation, VerifiablePresentationV1 } from "@concordium/web-sdk";
import { checkLegacyBinding, isLegacyPresentation, parseLegacy, walletChallenge, walletStatements, type LegacyFailure } from "./idlegacy";

/** Testnet Identity Providers asked for when the owner's own can't be read. */
const DEFAULT_ISSUERS = [0, 1, 2, 3, 4];

export const LEGACY_MESSAGES: Record<LegacyFailure, string> = {
  no_account_credential: BINDING_MESSAGES.no_account_credential,
  wrong_statement: BINDING_MESSAGES.wrong_statement,
  wrong_challenge: "The proof wasn't made for this badge and challenge.",
  unknown_nonce: BINDING_MESSAGES.unknown_nonce,
  nonce_expired: BINDING_MESSAGES.nonce_expired,
  nonce_reused: BINDING_MESSAGES.nonce_reused,
  cred_not_owner: BINDING_MESSAGES.cred_not_owner,
};

export interface AttestDeps {
  store: IdStore;
  /** Badge's current on-chain owner, or null if the badge has no active agent. */
  ownerOf: (badge: string) => Promise<string | null>;
  ownerCredIds: (owner: string) => Promise<string[]>;
  blockFacts: (hash: string) => Promise<{ finalized: boolean; slotTime: Date } | null>;
  verify: (vp: VerifiablePresentationV1.Type) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Browser Wallet format: verifyPresentation + getPublicData at the last finalized block. */
  verifyLegacy?: (vp: VerifiablePresentation) => Promise<{ ok: true; blockHash: string } | { ok: false; error: string }>;
  /** IdP ids of the owner's credentials, so the wallet only offers a credential that can pass. */
  issuers?: (owner: string) => Promise<number[] | null>;
  now?: () => Date;
}

export async function challenge(badge: string, d: AttestDeps) {
  const now = d.now?.() ?? new Date();
  const owner = await d.ownerOf(badge);
  if (!owner) return { status: 404 as const, body: { error: "no_active_agent", message: "No active agent with this badge." } };
  const n = await d.store.issue(badge, now.getTime());
  const issuers = (await d.issuers?.(owner).catch(() => null)) ?? DEFAULT_ISSUERS;
  return {
    status: 200 as const,
    body: {
      badge,
      nonce: n.nonceHex,
      request: buildRequest(badge, n.nonceHex, now),
      // For the Concordium Browser Wallet: requestVerifiablePresentation(wallet.challenge, wallet.statements).
      wallet: { challenge: walletChallenge(n.nonceHex, badge), statements: walletStatements(now, issuers.length ? issuers : DEFAULT_ISSUERS) },
    },
  };
}

export type AttestResult =
  | { status: 200; body: { attested: true; badge: string; statement: string; verifiedAt: string; blockHash: string; expiresAt: string; reverified: true; format: "web3id-v0" | "vp-v1" } }
  | { status: 400 | 403 | 404 | 503; body: { attested: false; error: string; message: string; failures?: (BindingFailure | LegacyFailure)[] } };

/** Browser Wallet path. `nonceHex` is the nonce the page got from /api/id/challenge. */
async function attestLegacy(badge: string, presentationJson: unknown, nonceHex: string | null, d: AttestDeps): Promise<AttestResult> {
  const now = d.now?.() ?? new Date();
  let vp: VerifiablePresentation;
  let parsed;
  try {
    ({ vp, parsed } = parseLegacy(presentationJson));
  } catch {
    return { status: 400, body: { attested: false, error: "bad_presentation", message: "That isn't a Concordium wallet presentation." } };
  }
  if (!d.verifyLegacy) return { status: 503, body: { attested: false, error: "chain_unreachable", message: "I can't check wallet proofs here. Try again." } };
  const owner = await d.ownerOf(badge);
  if (!owner) return { status: 404, body: { attested: false, error: "no_active_agent", message: "No active agent with this badge." } };
  const issued = nonceHex ? await d.store.getNonce(nonceHex) : null;
  const issuedForBadge = issued && issued.badge === badge ? issued : null;
  let ownerCredIds: string[];
  try {
    ownerCredIds = await d.ownerCredIds(owner);
  } catch {
    return { status: 503, body: { attested: false, error: "chain_unreachable", message: "I couldn't reach the chain to check the proof. Try again." } };
  }
  const failures = checkLegacyBinding({ parsed, badge, now, nonceHex, issued: issuedForBadge, ownerCredIds });
  if (failures.length) return { status: 403, body: { attested: false, error: failures[0]!, message: failures.map((f) => LEGACY_MESSAGES[f]).join(" "), failures } };
  if (!(await d.store.consume(nonceHex!, now.getTime()))) {
    return { status: 403, body: { attested: false, error: "nonce_reused", message: BINDING_MESSAGES.nonce_reused, failures: ["nonce_reused"] } };
  }
  const v = await d.verifyLegacy(vp);
  if (!v.ok) return { status: 403, body: { attested: false, error: "proof_invalid", message: `The proof didn't verify against the chain (${v.error}).` } };
  const a: Attestation = {
    badge,
    ownerAccount: owner,
    statement: statementLabel(parsed as unknown as Parameters<typeof statementLabel>[0]),
    verifiedAt: now.toISOString(),
    blockHash: v.blockHash,
    presentation: presentationJson,
    anchorTx: null,
    expiresAt: attestationExpiry(now),
    format: "web3id-v0",
  };
  await d.store.saveAttestation(a);
  return { status: 200, body: { attested: true, badge, statement: a.statement, verifiedAt: a.verifiedAt, blockHash: a.blockHash, expiresAt: a.expiresAt, reverified: true, format: "web3id-v0" } };
}

export async function attest(badge: string, presentationJson: unknown, d: AttestDeps, nonceHex: string | null = null): Promise<AttestResult> {
  if (isLegacyPresentation(presentationJson)) return attestLegacy(badge, presentationJson, nonceHex, d);
  const now = d.now?.() ?? new Date();
  let vp: VerifiablePresentationV1.Type;
  let parsed;
  try {
    ({ vp, parsed } = parsePresentation(presentationJson));
  } catch {
    return { status: 400, body: { attested: false, error: "bad_presentation", message: "That isn't a Concordium VerifiablePresentationV1." } };
  }
  const owner = await d.ownerOf(badge);
  if (!owner) return { status: 404, body: { attested: false, error: "no_active_agent", message: "No active agent with this badge." } };
  const issued = parsed.nonceHex ? await d.store.getNonce(parsed.nonceHex) : null;
  const issuedForBadge = issued && issued.badge === badge ? issued : null;
  let ownerCredIds: string[];
  let block;
  try {
    [ownerCredIds, block] = await Promise.all([d.ownerCredIds(owner), parsed.blockHash ? d.blockFacts(parsed.blockHash) : Promise.resolve(null)]);
  } catch {
    return { status: 503, body: { attested: false, error: "chain_unreachable", message: "I couldn't reach the chain to check the proof. Try again." } };
  }
  const failures = checkBinding({ parsed, badge, now, issued: issuedForBadge, ownerCredIds, block });
  if (failures.length) {
    return { status: 403, body: { attested: false, error: failures[0]!, message: failures.map((f) => BINDING_MESSAGES[f]).join(" "), failures } };
  }
  // Single use: claim the nonce before the expensive check, so a replay in parallel loses.
  if (!(await d.store.consume(parsed.nonceHex!, now.getTime()))) {
    return { status: 403, body: { attested: false, error: "nonce_reused", message: BINDING_MESSAGES.nonce_reused, failures: ["nonce_reused"] } };
  }
  const v = await d.verify(vp);
  if (!v.ok) return { status: 403, body: { attested: false, error: "proof_invalid", message: `The proof didn't verify against the chain (${v.error}).` } };
  const a: Attestation = {
    badge,
    ownerAccount: owner,
    statement: statementLabel(parsed),
    verifiedAt: now.toISOString(),
    blockHash: parsed.blockHash!,
    presentation: presentationJson,
    anchorTx: null,
    expiresAt: attestationExpiry(now),
    format: "vp-v1",
  };
  await d.store.saveAttestation(a);
  return { status: 200, body: { attested: true, badge, statement: a.statement, verifiedAt: a.verifiedAt, blockHash: a.blockHash, expiresAt: a.expiresAt, reverified: true, format: "vp-v1" } };
}
