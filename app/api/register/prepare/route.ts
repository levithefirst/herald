import { prepareRegister } from "@/lib/register";
import { registerDeps } from "@/lib/registerdeps";
import { registerRoute } from "@/lib/registerroute";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Step 1 of /register: the card and the unsigned register transaction for the wallet account in the body. Signs nothing. */
export const POST = registerRoute("/api/register/prepare", async (req) => {
  const b = (await req.json().catch(() => null)) as { owner?: unknown; name?: unknown } | null;
  return prepareRegister(registerDeps(req), { owner: b?.owner, name: b?.name });
});
