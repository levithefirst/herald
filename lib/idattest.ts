/** Challenge and attest flows for /api/id/*. Dependencies are injected so every binding failure is unit-tested. */
import { attestationExpiry, type Attestation, type IdStore } from "./idstore";
import { BINDING_MESSAGES, buildRequest, checkBinding, parsePresentation, statementLabel, type BindingFailure } from "./idproof";
import type { VerifiablePresentationV1 } from "@concordium/web-sdk";

export interface AttestDeps {
  store: IdStore;
  /** Badge's current on-chain owner, or null if the badge has no active agent. */
  ownerOf: (badge: string) => Promise<string | null>;
  ownerCredIds: (owner: string) => Promise<string[]>;
  blockFacts: (hash: string) => Promise<{ finalized: boolean; slotTime: Date } | null>;
  verify: (vp: VerifiablePresentationV1.Type) => Promise<{ ok: true } | { ok: false; error: string }>;
  now?: () => Date;
}

export async function challenge(badge: string, d: AttestDeps) {
  const now = d.now?.() ?? new Date();
  const owner = await d.ownerOf(badge);
  if (!owner) return { status: 404 as const, body: { error: "no_active_agent", message: "No active agent with this badge." } };
  const n = await d.store.issue(badge, now.getTime());
  return { status: 200 as const, body: { badge, nonce: n.nonceHex, request: buildRequest(badge, n.nonceHex, now) } };
}

export type AttestResult =
  | { status: 200; body: { attested: true; badge: string; statement: string; verifiedAt: string; blockHash: string; expiresAt: string; reverified: true } }
  | { status: 400 | 403 | 404 | 503; body: { attested: false; error: string; message: string; failures?: BindingFailure[] } };

export async function attest(badge: string, presentationJson: unknown, d: AttestDeps): Promise<AttestResult> {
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
  };
  await d.store.saveAttestation(a);
  return { status: 200, body: { attested: true, badge, statement: a.statement, verifiedAt: a.verifiedAt, blockHash: a.blockHash, expiresAt: a.expiresAt, reverified: true } };
}
