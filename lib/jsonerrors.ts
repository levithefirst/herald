/**
 * Every /api handler is wrapped so an unexpected error becomes JSON `{error, message}` with 502 (an upstream such as the
 * registry or the chain failed) or 503 (Herald itself couldn't answer), never an empty 500, a path or a stack.
 * The full error goes to the server log as one line, without secrets.
 */
import { RegistryError } from "./registry";

export function errorResponse(e: unknown, route: string): Response {
  const upstream = e instanceof RegistryError || /fetch failed|ECONNRESET|ETIMEDOUT|UNAVAILABLE|ENOTFOUND|timeout|aborted/i.test(String((e as Error)?.message ?? e));
  const message = upstream
    ? "An upstream service (the Agent Registry or the chain) didn't answer. Try again in a minute."
    : "Herald couldn't answer this request right now. Try again in a minute.";
  const short = String((e as Error)?.message ?? e).replace(/(\/[\w.@-]+){2,}/g, "[path]").slice(0, 160);
  console.warn(`[herald] ${route} failed: ${(e as Error)?.name ?? "Error"}: ${short}`);
  return Response.json({ error: upstream ? "upstream_unavailable" : "unavailable", message }, { status: upstream ? 502 : 503, headers: { "cache-control": "no-store", "access-control-allow-origin": "*" } });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withJsonErrors<A extends any[]>(handler: (...args: A) => Response | Promise<Response>, route: string) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      return errorResponse(e, route);
    }
  };
}
