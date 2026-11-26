import type { DoorDeps } from "./door";
import { badgeDeps } from "./deps";
import { getResourceServer, priceMicroCcd } from "./x402";
import { RESOURCES } from "./headline";
import { record } from "./receipts";
import { settleFacts } from "./chain";

export function doorDeps(): DoorDeps {
  return {
    badge: badgeDeps(),
    resourceServer: getResourceServer,
    resources: RESOURCES,
    payTo: process.env.HERALD_PAYTO_ADDRESS || undefined,
    priceMicroCcd: priceMicroCcd(),
    record,
    settleFacts: (h) => settleFacts(h),
  };
}
