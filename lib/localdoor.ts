/**
 * Knock on one of this deployment's own doors in-process (no HTTP hop to itself), using the exact handlers the
 * HTTP routes use: /api/crawl/{slug} through @herald/door, /api/door/{resource} through knock().
 * Anything else is refused, so tools can't be pointed at arbitrary URLs.
 */
import { crawlDoor, resolveArticle } from "./crawl";
import { knock } from "./door";
import { doorDeps } from "./door-deps";
import type { Check } from "./badge";

export interface LocalResponse {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

export function doorPath(url: string): { kind: "crawl" | "door"; name: string } | null {
  let p: string;
  try {
    p = new URL(url, "https://herald.local").pathname;
  } catch {
    return null;
  }
  const crawl = p.match(/^\/api\/crawl\/([a-z0-9-]{1,64})$/);
  if (crawl && crawl[1] !== "report") return { kind: "crawl", name: crawl[1]! };
  const door = p.match(/^\/api\/door\/([a-z0-9-]{1,64})$/);
  if (door) return { kind: "door", name: door[1]! };
  return null;
}

export async function localKnock(
  url: string,
  headers: Record<string, string | undefined>,
  opts: { source: string; ip?: string; onCheck?: (c: Check) => void | Promise<void> },
): Promise<LocalResponse> {
  const where = doorPath(url);
  if (!where) return { status: 400, headers: {}, body: { error: "not_a_herald_door", message: "Use a door on this Herald: /api/crawl/{slug} or /api/door/{resource}." } };
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  if (where.kind === "crawl") {
    const resource = resolveArticle(where.name);
    if (!resource) return { status: 404, headers: {}, body: { error: "not_found", message: "No such article." } };
    const r = await crawlDoor({ source: opts.source, onCheck: opts.onCheck }).handle({ url, headers: lower, ip: opts.ip ?? opts.source }, resource);
    return { status: r.status, headers: lowerKeys(r.headers), body: r.body as Record<string, unknown> };
  }
  const r = await knock({ resource: where.name, url, source: opts.source, headers: lower }, doorDeps(), opts.onCheck);
  return { status: r.status, headers: lowerKeys(r.headers), body: r.body };
}

function lowerKeys(h: Record<string, string>) {
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
}
