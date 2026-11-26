import type { DoorDeps } from "./door";
import { badgeDeps } from "./deps";
import { getResourceServer, priceAsset, priceMicroCcd } from "./x402";
import { pricing } from "./pricing";
import { passSecret, passStore } from "./pass";
import { RESOURCES } from "./headline";
import { record } from "./receipts";
import { bumpCounter } from "./counters";
import { settleFacts } from "./chain";

export function doorDeps(): DoorDeps {
  return {
    badge: badgeDeps(),
    resourceServer: getResourceServer,
    resources: RESOURCES,
    payTo: process.env.HERALD_PAYTO_ADDRESS || undefined,
    priceMicroCcd: priceMicroCcd(),
    priceAsset: priceAsset(),
    priceGuard: pricing(),
    pass: { secret: passSecret(), store: passStore(), minutes: pricing().pass.minutes, maxUses: pricing().pass.maxUses },
    record,
    countBadgeless: (scope) => bumpCounter(scope, "refused", "no_badge"),
    settleFacts: (h) => settleFacts(h),
  };
}
