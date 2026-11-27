import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { BodySchema, facilitatorOr503, payToAllowed } from "../_shared";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function handlePOST(req: Request) {
  const { f, res } = facilitatorOr503();
  if (!f) return res;
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ isValid: false, invalidReason: "bad_request" }, { status: 400 });
  if (!payToAllowed(parsed.data.paymentRequirements)) return Response.json({ isValid: false, invalidReason: "payee_not_herald" }, { status: 403 });
  const r = await f.verify(parsed.data.paymentPayload as unknown as PaymentPayload, parsed.data.paymentRequirements as unknown as PaymentRequirements);
  return Response.json(r);
}

export const POST = withJsonErrors(handlePOST, "/api/facilitator/verify");
