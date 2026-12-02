import { lookup, RegisterError } from "@/lib/register";
import { registerDeps } from "@/lib/registerdeps";
import { registerRoute } from "@/lib/registerroute";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Where an account's badge stands: none, registered (its card doesn't name the badge yet) or ready. */
export const GET = registerRoute("/api/register/status", async (req) => {
  const owner = new URL(req.url).searchParams.get("owner");
  if (!owner) throw new RegisterError(400, "bad_account", "Say which account: ?owner=<address>.");
  return lookup(registerDeps(req), owner);
});
