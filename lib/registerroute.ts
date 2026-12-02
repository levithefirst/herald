/** Shared wrapper for the /api/register routes: rate limit, JSON, and RegisterError turned into a plain status and message. */
import { apiLimit, limited } from "./ratelimit";
import { withJsonErrors } from "./jsonerrors";
import { RegisterError } from "./register";

export function registerRoute(name: string, run: (req: Request) => Promise<unknown>) {
  return withJsonErrors(async (req: Request) => {
    const lim = await apiLimit(req, "register");
    if (!lim.ok) return limited(lim);
    try {
      return Response.json(await run(req), { headers: { "cache-control": "no-store" } });
    } catch (e) {
      if (e instanceof RegisterError) return Response.json({ error: e.code, message: e.message }, { status: e.status, headers: { "cache-control": "no-store" } });
      throw e;
    }
  }, name);
}
