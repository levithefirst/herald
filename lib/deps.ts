/** Wires the real registry, chain identity and card fetcher together for route handlers. */
import { config } from "./config";
import { registry } from "./registry";
import { grpc } from "./chain";
import { createIdentitySource } from "./identity";
import { defaultCardFetcher, type BadgeDeps } from "./badge";

let identity: ReturnType<typeof createIdentitySource> | undefined;

export function badgeDeps(): BadgeDeps {
  identity ??= createIdentitySource(() => grpc());
  return { registry: registry(), identity, fetchCard: defaultCardFetcher, trusted: config().trustedRegistries };
}
