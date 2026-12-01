import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { BodySchema, facilitatorOr503, payToAllowed } from "../_shared";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Public settle endpoint, restricted: it only sponsors payments to Herald's own payTo and needs the admin token.
 * The door itself settles in-process and never goes through this route.
 */
async function handlePOST(req: Request) {
  const { f, res } = facilitatorOr503();
  if (!f) return res;
  const token = process.env.HERALD_ADMIN_TOKEN;
  if (!token || req.headers.get("authorization") !== `Bearer ${token}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, errorReason: "bad_request" }, { status: 400 });
  if (!payToAllowed(parsed.data.paymentRequirements)) return Response.json({ success: false, errorReason: "payee_not_herald" }, { status: 403 });
  const r = await f.settle(parsed.data.paymentPayload as unknown as PaymentPayload, parsed.data.paymentRequirements as unknown as PaymentRequirements);
  return Response.json(r);
}

export const POST = withJsonErrors(handlePOST, "/api/facilitator/settle");
