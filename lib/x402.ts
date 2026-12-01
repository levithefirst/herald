/**
 * x402 on Concordium, run inside Herald:
 *  - an in-process facilitator (@x402/concordium/exact/facilitator) whose sponsor is Herald's throwaway testnet account,
 *  - a resource server (@x402/core/server) that talks to it without an HTTP hop,
 *  - the payer-binding hooks: Herald only settles if the verified payer is the badge's agentWallet (fallback owner).
 */
import { x402Facilitator } from "@x402/core/facilitator";
import { x402ResourceServer, type FacilitatorClient } from "@x402/core/server";
import type { PaymentPayload, PaymentRequirements, SettleResponse, SupportedResponse, VerifyResponse } from "@x402/core/types";
import { CONCORDIUM_TESTNET_CAIP2, toConcordiumFacilitatorSigner } from "@x402/concordium";
import { ExactConcordiumScheme as FacilitatorScheme } from "@x402/concordium/exact/facilitator";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import { grpcTarget } from "./chain";
import { loadWallet } from "./wallet";
import { pricing } from "./pricing";

export const NETWORK = CONCORDIUM_TESTNET_CAIP2;

/** Context Herald passes through x402 as `transportContext`. */
export interface DoorPaymentContext {
  expectedPayer: string;
  expectedPayerSource: "agentWallet" | "owner";
}

/** The sender written in the client-signed V1 transaction. Authenticated only after facilitator verify. */
export function payloadSender(p: { payload?: Record<string, unknown> }): string | null {
  const tx = (p.payload as { signedTransaction?: { header?: { sender?: unknown } } } | undefined)?.signedTransaction;
  const s = tx?.header?.sender;
  return typeof s === "string" ? s : null;
}

export function bindingError(payer: string | null | undefined, ctx: DoorPaymentContext | undefined): string | null {
  if (!ctx?.expectedPayer) return "no_expected_payer";
  if (!payer) return "no_payer";
  return payer === ctx.expectedPayer ? null : "payer_not_agent_wallet";
}

/** Wraps an x402Facilitator as a FacilitatorClient (same process, no HTTP). */
export class LocalFacilitatorClient implements FacilitatorClient {
  constructor(private readonly f: Pick<x402Facilitator, "verify" | "settle" | "getSupported">) {}
  verify(p: PaymentPayload, r: PaymentRequirements): Promise<VerifyResponse> {
    return this.f.verify(p, r);
  }
  settle(p: PaymentPayload, r: PaymentRequirements): Promise<SettleResponse> {
    return this.f.settle(p, r);
  }
  async getSupported(): Promise<SupportedResponse> {
    return this.f.getSupported() as SupportedResponse;
  }
}

let facilitator: x402Facilitator | null | undefined;

/** Herald's own facilitator, or null when the sponsor key isn't configured (then the door can't take payments). */
export function getFacilitator(): x402Facilitator | null {
  if (facilitator !== undefined) return facilitator;
  const sponsor = loadWallet("FACILITATOR_SPONSOR");
  if (!sponsor) return (facilitator = null);
  const configured = process.env.FACILITATOR_SPONSOR_ADDRESS;
  if (configured && configured !== sponsor.address.address) {
    throw new Error("FACILITATOR_SPONSOR_ADDRESS does not match the sponsor wallet export");
  }
  const { host, port } = grpcTarget();
  const signer = toConcordiumFacilitatorSigner(sponsor.address.address, sponsor.signer, { host, port, useTls: true, network: NETWORK });
  facilitator = new x402Facilitator().register(NETWORK, new FacilitatorScheme({ signer, requireFinalization: true, finalizationTimeoutMs: 60_000 }));
  return facilitator;
}

/** Adds Herald's payer-binding hooks to a resource server. Exported for tests. */
export function withBindingHooks(rs: x402ResourceServer): x402ResourceServer {
  // Cheap early refusal before any chain reads. The claim is re-checked after verify and before settle.
  rs.onBeforeVerify(async ({ paymentPayload, transportContext }) => {
    const err = bindingError(payloadSender(paymentPayload), transportContext as DoorPaymentContext | undefined);
    if (err) return { abort: true, reason: err, message: "payer is not the badge's agentWallet" };
  });
  // Last gate before any funds move.
  rs.onBeforeSettle(async ({ paymentPayload, transportContext }) => {
    const err = bindingError(payloadSender(paymentPayload), transportContext as DoorPaymentContext | undefined);
    if (err) return { abort: true, reason: err, message: "payer is not the badge's agentWallet" };
  });
  return rs;
}

let server: { rs: x402ResourceServer; ready: Promise<void> } | null | undefined;

export async function getResourceServer(): Promise<x402ResourceServer | null> {
  if (server === undefined) {
    const f = getFacilitator();
    if (!f) server = null;
    else {
      const rs = withBindingHooks(new x402ResourceServer(new LocalFacilitatorClient(f)).register(NETWORK, new ServerScheme()));
      server = { rs, ready: rs.initialize() };
    }
  }
  if (!server) return null;
  await server.ready;
  return server.rs;
}

/** Price in atomic units of `priceAsset()` (microCCD for CCD). See lib/pricing.ts. */
export function priceMicroCcd(): string {
  return pricing().atomic;
}

export function priceAsset(): string {
  return pricing().asset;
}
