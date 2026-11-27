/** Wires the real registry, chain identity, ID proofs and card fetcher together for route handlers. */
import { config, parseTrustedRegistries } from "./config";
import { registry } from "./registry";
import { grpc } from "./chain";
import { createIdpSource, createPersonSource, type IdentitySource } from "./identity";
import { defaultCardFetcher, type BadgeDeps } from "./badge";
import { idStore } from "./idstore";
import { parsePresentation, verifyOnChain } from "./idproof";
import { isLegacyPresentation, parseLegacy, verifyLegacyOnChain } from "./idlegacy";

let identity: IdentitySource | undefined;

export function personSource(): IdentitySource {
  identity ??= createPersonSource({
    getAttestation: (b) => idStore().getAttestation(b),
    reverify: async (a) => {
      try {
        const r =
          a.format === "web3id-v0" || isLegacyPresentation(a.presentation)
            ? await verifyLegacyOnChain(parseLegacy(a.presentation).vp, grpc())
            : await verifyOnChain(parsePresentation(a.presentation).vp, grpc());
        // An unreachable node is "unknown", not "invalid".
        if (!r.ok && /UNAVAILABLE|ECONNRESET|connect|timeout|deadline/i.test(r.error)) return null;
        return r.ok;
      } catch {
        return null;
      }
    },
    idp: createIdpSource(() => grpc()),
  });
  return identity;
}

export function badgeDeps(trustedOverride?: string[]): BadgeDeps {
  const trusted = trustedOverride?.length ? parseTrustedRegistries(trustedOverride.join(";")) : config().trustedRegistries;
  return { registry: registry(), identity: personSource(), fetchCard: defaultCardFetcher, trusted };
}

import type { AttestDeps } from "./idattest";
import { blockFacts, ownerCredentialIds } from "./idproof";
import { parseBadge, isTrusted } from "./badge";

/** Real dependencies for /api/id/*: registry for the owner, gRPC for credentials, block and verification. */
const idp = createIdpSource(() => grpc());

export function attestDeps(): AttestDeps {
  return {
    store: idStore(),
    ownerOf: async (badge) => {
      try {
        const p = parseBadge(badge);
        if (!isTrusted(p.contract, config().trustedRegistries)) return null;
        const cb = await registry().checkBadge(p.short);
        return cb.on_chain && cb.on_chain.status === "Active" ? cb.on_chain.owner_account : null;
      } catch {
        return null;
      }
    },
    ownerCredIds: (owner) => ownerCredentialIds(grpc(), owner),
    blockFacts: (h) => blockFacts(grpc(), h),
    verify: (vp) => verifyOnChain(vp, grpc()),
    verifyLegacy: (vp) => verifyLegacyOnChain(vp, grpc()),
    issuers: async (owner) => {
      const r = await idp.lookup(owner).catch(() => null);
      return r?.status === "pass" ? r.idpIds : null;
    },
  };
}
