import { z } from "zod";
import { getFacilitator } from "@/lib/x402";

/** Same shape as the x402 facilitator HTTP API: { x402Version, paymentPayload, paymentRequirements }. */
export const BodySchema = z.object({
  x402Version: z.number().optional(),
  paymentPayload: z.record(z.string(), z.unknown()),
  paymentRequirements: z.record(z.string(), z.unknown()),
});

export function facilitatorOr503() {
  const f = getFacilitator();
  if (!f) return { f: null, res: Response.json({ error: "facilitator_not_configured" }, { status: 503 }) };
  return { f, res: null };
}

/** Herald's facilitator only sponsors payments to Herald's own payTo, so nobody else can spend the sponsor's fees. */
export function payToAllowed(reqs: Record<string, unknown>): boolean {
  const allowed = [process.env.HERALD_PAYTO_ADDRESS, process.env.HERALD_PUBLISHER_PAYTO_ADDRESS].filter(Boolean);
  return typeof reqs.payTo === "string" && allowed.includes(reqs.payTo);
}
