/**
 * Step 6, "A person stands behind it". The badge's owner must have proved with Concordium ID,
 * in zero knowledge, that they are over 18, bound to this badge (see lib/idproof.ts). Herald never
 * learns the birthday. The Identity Provider's name is shown as a secondary line.
 */
import { AccountAddress } from "@concordium/web-sdk";
import type { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import type { Attestation } from "./idstore";

export type IdpResult =
  | { status: "pass"; idpName: string; idpIds: number[]; credentialCount: number }
  | { status: "fail"; reason: string }
  | { status: "skip"; reason: string };

export interface IdpSource {
  lookup(ownerAccount: string): Promise<IdpResult>;
}

export interface PersonProof {
  statement: string;
  verifiedAt: string;
  expiresAt: string;
  blockHash: string;
  reverified: boolean | null;
  anchorTx: string | null;
}

export type PersonResult =
  | { status: "pass"; proof: PersonProof; idpName: string | null }
  | { status: "fail"; reason: string; why: string }
  | { status: "skip"; reason: string };

export interface IdentitySource {
  lookup(ownerAccount: string, badge: string): Promise<PersonResult>;
}

export const PERSON_MESSAGES = {
  none: "Nobody has proved a real person stands behind this badge yet.",
  expired: "The owner's proof expired. They need to prove it again.",
  ownerChanged: "The badge changed hands since its owner proved who stands behind it.",
} as const;

const TEN_MIN = 10 * 60 * 1000;

interface MinimalChain {
  getAccountInfo: ConcordiumGRPCNodeClient["getAccountInfo"];
  getIdentityProviders: ConcordiumGRPCNodeClient["getIdentityProviders"];
}

/** IdP name of the owner account's credentials, over gRPC, cached 10 minutes. */
export function createIdpSource(getChain: () => MinimalChain, now: () => number = Date.now): IdpSource {
  let idps: { at: number; names: Map<number, string> } | undefined;
  const cache = new Map<string, { at: number; value: IdpResult }>();
  async function idpNames(chain: MinimalChain) {
    if (idps && now() - idps.at < TEN_MIN) return idps.names;
    const names = new Map<number, string>();
    for await (const ip of chain.getIdentityProviders()) names.set(ip.ipIdentity, ip.ipDescription.name);
    idps = { at: now(), names };
    return names;
  }
  return {
    async lookup(ownerAccount) {
      const hit = cache.get(ownerAccount);
      if (hit && now() - hit.at < TEN_MIN) return hit.value;
      let value: IdpResult;
      try {
        const chain = getChain();
        let info;
        try {
          info = await chain.getAccountInfo(AccountAddress.fromBase58(ownerAccount));
        } catch (e) {
          if (/not found|NOT_FOUND/i.test(String(e))) {
            value = { status: "fail", reason: "The owner account doesn't exist on chain." };
            cache.set(ownerAccount, { at: now(), value });
            return value;
          }
          throw e;
        }
        const creds = Object.values(info.accountCredentials ?? {});
        const ids = [
          ...new Set(
            creds.map((c) => (c as { value?: { contents?: { ipIdentity?: number } } }).value?.contents?.ipIdentity).filter((x): x is number => typeof x === "number"),
          ),
        ];
        if (!ids.length) value = { status: "fail", reason: "The owner account has no identity credential." };
        else {
          const names = await idpNames(chain);
          value = { status: "pass", idpName: ids.map((i) => names.get(i) ?? `Identity Provider #${i}`).join(", "), idpIds: ids, credentialCount: creds.length };
        }
      } catch {
        return { status: "skip", reason: "Couldn't reach the chain for the Identity Provider name." };
      }
      cache.set(ownerAccount, { at: now(), value });
      return value;
    },
  };
}

/** Kept for callers that only need the IdP name (selftest). */
export const createIdentitySourceForIdp = createIdpSource;

export interface PersonDeps {
  getAttestation: (badge: string) => Promise<Attestation | null>;
  /** Live re-verification of the stored presentation; null when the chain can't be reached. */
  reverify: (a: Attestation) => Promise<boolean | null>;
  idp?: IdpSource;
  /** Called after a successful re-check of a row with no anchor yet, so the anchor is retried. */
  onVerifiedUnanchored?: (a: Attestation) => void;
  now?: () => number;
}

export function createPersonSource(d: PersonDeps): IdentitySource {
  const now = d.now ?? Date.now;
  const reCache = new Map<string, { at: number; v: boolean | null; key: string }>();
  return {
    async lookup(ownerAccount, badge) {
      let a: Attestation | null;
      try {
        a = await d.getAttestation(badge);
      } catch {
        return { status: "skip", reason: "Couldn't read the identity proofs store." };
      }
      if (!a) return { status: "fail", reason: PERSON_MESSAGES.none, why: "no_attestation" };
      if (new Date(a.expiresAt).getTime() < now()) return { status: "fail", reason: PERSON_MESSAGES.expired, why: "expired" };
      if (a.ownerAccount !== ownerAccount) return { status: "fail", reason: PERSON_MESSAGES.ownerChanged, why: "owner_changed" };
      const key = `${a.badge}:${a.verifiedAt}`;
      // Only a successful re-verify is cached (10 minutes). A failure or "couldn't reach the chain" is re-checked next time.
      let hit = reCache.get(a.badge);
      if (!hit || hit.key !== key || now() - hit.at > TEN_MIN) {
        const v = await d.reverify(a).catch(() => null);
        hit = { at: now(), v, key };
        if (v === true) reCache.set(a.badge, hit);
        else reCache.delete(a.badge);
        if (v === true && !a.anchorTx) {
          try {
            d.onVerifiedUnanchored?.(a);
          } catch {}
        }
      }
      if (hit.v === false) return { status: "fail", reason: "The owner's proof no longer verifies against the chain.", why: "reverify_failed" };
      const idp = d.idp ? await d.idp.lookup(ownerAccount).catch(() => null) : null;
      return {
        status: "pass",
        idpName: idp?.status === "pass" ? idp.idpName : null,
        proof: { statement: a.statement, verifiedAt: a.verifiedAt, expiresAt: a.expiresAt, blockHash: a.blockHash, reverified: hit.v, anchorTx: a.anchorTx },
      };
    },
  };
}
