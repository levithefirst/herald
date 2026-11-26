import { readFileSync } from "node:fs";
import path from "node:path";
import { CheckBadgeSchema, RegistryError } from "@/lib/registry";
import type { BadgeDeps, CardFetcher } from "@/lib/badge";
import type { IdentityResult } from "@/lib/identity";
import { TESTNET_REGISTRY } from "@/lib/config";

export function fixture<T = Record<string, unknown>>(name: string): T {
  return JSON.parse(readFileSync(path.join(__dirname, "fixtures", `${name}.recorded.json`), "utf8"));
}

export const VALID = "JyP9YSCVSSoVnymrwPth6";
export const BROKEN = "JyP9TtQC3HCNrTYR3sc2T";
export const REVOKED = "JyP9U6SVHZgayqA5XfHfA";
export const NOT_FOUND = "JyP9V5dupAgxNyUmSS4CG";
export const UNTRUSTED = "KLLYYkKhESVcDPjy7nGZh";

const byBadge: Record<string, string> = {
  [VALID]: "check-badge-valid",
  [BROKEN]: "check-badge-broken-card",
  [REVOKED]: "check-badge-revoked",
  [NOT_FOUND]: "check-badge-not-found",
};

export function fakeDeps(over: { identity?: IdentityResult; cardBytes?: Uint8Array | null; registryDown?: boolean; httpStatus?: number } = {}): BadgeDeps {
  const card = fixture<{ url: string; bytes_b64: string }>("card-valid");
  const fetchCard: CardFetcher = async (url) => {
    if (over.cardBytes === null) throw new Error("network");
    if (url === card.url) return { status: 200, bytes: over.cardBytes ?? Buffer.from(card.bytes_b64, "base64") };
    return { status: 404, bytes: new Uint8Array() };
  };
  return {
    trusted: [{ index: TESTNET_REGISTRY.index, subindex: TESTNET_REGISTRY.subindex }],
    fetchCard,
    registry: {
      async checkBadge(id: string) {
        if (over.registryDown) throw new TypeError("fetch failed");
        if (over.httpStatus) throw new RegistryError("x", over.httpStatus, "x");
        const f = byBadge[id];
        if (!f) throw new RegistryError("no agent", 404, "not_found");
        return CheckBadgeSchema.parse(fixture<{ response: unknown }>(f).response);
      },
      async getAgentWallet() {
        return fixture<{ response: { agent_wallet: string } }>("agent-wallet-valid").response;
      },
    },
    identity: {
      async lookup() {
        return over.identity ?? { status: "pass", idpName: "Concordium testnet IP", idpIds: [0], credentialCount: 1 };
      },
    },
  };
}
