import { facilitatorOr503 } from "../_shared";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handleGET() {
  const { f, res } = facilitatorOr503();
  if (!f) return res;
  return Response.json(f.getSupported());
}

export const GET = withJsonErrors(handleGET, "/api/facilitator/supported");
