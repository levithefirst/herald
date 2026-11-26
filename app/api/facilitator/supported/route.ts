import { facilitatorOr503 } from "../_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const { f, res } = facilitatorOr503();
  if (!f) return res;
  return Response.json(f.getSupported());
}
