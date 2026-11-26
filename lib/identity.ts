/**
 * "A person stands behind it." Every Concordium account is opened from an identity
 * issued by an Identity Provider. Herald reads only which IdP vouched for the owner
 * account's credentials, never anything about the person.
 */
import { AccountAddress } from "@concordium/web-sdk";
import type { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";

export type IdentityResult =
  | { status: "pass"; idpName: string; idpIds: number[]; credentialCount: number }
  | { status: "fail"; reason: string }
  | { status: "skip"; reason: string };

export interface IdentitySource {
  lookup(ownerAccount: string): Promise<IdentityResult>;
}

const TEN_MIN = 10 * 60 * 1000;

interface MinimalChain {
  getAccountInfo: ConcordiumGRPCNodeClient["getAccountInfo"];
  getIdentityProviders: ConcordiumGRPCNodeClient["getIdentityProviders"];
}

export function createIdentitySource(getChain: () => MinimalChain, now: () => number = Date.now): IdentitySource {
  let idps: { at: number; names: Map<number, string> } | undefined;
  const cache = new Map<string, { at: number; value: IdentityResult }>();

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
      let value: IdentityResult;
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
            creds
              .map((c) => (c as { value?: { contents?: { ipIdentity?: number } } }).value?.contents?.ipIdentity)
              .filter((x): x is number => typeof x === "number"),
          ),
        ];
        if (!ids.length) {
          value = { status: "fail", reason: "The owner account has no identity credential." };
        } else {
          const names = await idpNames(chain);
          const idpName = ids.map((i) => names.get(i) ?? `Identity Provider #${i}`).join(", ");
          value = { status: "pass", idpName, idpIds: ids, credentialCount: creds.length };
        }
      } catch {
        // Do not cache outages. A skip is shown, it is never a pass.
        return { status: "skip", reason: "Couldn't reach the chain for the Identity Provider name." };
      }
      cache.set(ownerAccount, { at: now(), value });
      return value;
    },
  };
}
