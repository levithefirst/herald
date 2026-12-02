import { finishRegister } from "@/lib/register";
import { registerDeps } from "@/lib/registerdeps";
import { registerRoute } from "@/lib/registerroute";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Step 2 of /register: the second card (naming the badge) and the unsigned transaction that pins it. Owner only. */
export const POST = registerRoute("/api/register/finish", async (req) => {
  const b = (await req.json().catch(() => null)) as { owner?: unknown; tokenId?: unknown } | null;
  return finishRegister(registerDeps(req), { owner: b?.owner, tokenId: b?.tokenId });
});
