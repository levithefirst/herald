/**
 * @herald/door: put Herald in front of an API route.
 *
 * Framework-agnostic core (`handle`) plus two adapters: a Next.js route wrapper (`next`) and an
 * Express-style middleware (`express`). The door engine does the actual checks and payment
 * (Herald's engine: Agent Registry + Concordium ID + x402 on Concordium). This package holds
 * the policy: who gets the fast lane, who stays on the free tier, enforce or log-only.
 */

export type Lane = "fast" | "free" | "refused" | "payment_required" | "throttled" | "unavailable" | "log" | "not_found";
export type Mode = "enforce" | "log-only";

export interface Resource {
  /** Stable name, written on receipts, e.g. "crawl:payer-binding". */
  name: string;
  description: string;
  /** Full content. Only produced for admitted (or log-only) requests. */
  produce: () => Promise<unknown>;
  /** What an unbadged visitor on the free tier gets, e.g. title and first paragraph. */
  teaser?: () => Promise<unknown>;
}

export interface DoorRequest {
  url: string;
  headers: Record<string, string | undefined>;
  /** Client IP, used only for free-tier counting. Never stored in clear. */
  ip: string;
}

export interface DoorResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
  lane: Lane;
}

export interface EngineKnock {
  resource: string;
  description: string;
  url: string;
  headers: Record<string, string | undefined>;
  payTo: string;
  priceMicroCcd: string;
  produce: () => Promise<unknown>;
  source: string;
  trustedRegistries?: string[];
}

export interface EngineCheck {
  badge: string | null;
  passed: boolean;
  reasons: string[];
  failedStep: number | null;
}

export interface DoorEngine {
  /** The full door: badge checks, x402 payment, payer binding, settle. Returns 200, 402 or 403. */
  knock(k: EngineKnock): Promise<{ status: number; headers: Record<string, string>; body: Record<string, unknown> }>;
  /** Free checks only (no payment), for log-only mode. */
  check(headers: Record<string, string | undefined>, trustedRegistries?: string[]): Promise<EngineCheck>;
}

export interface Decision {
  at: string;
  resource: string;
  lane: Lane;
  status: number;
  badge: string | null;
  reasons: string[];
  mode: Mode;
}

export interface FreeTierCounter {
  /** Adds one hit for `key` in the current hour and returns the new count. */
  hit(key: string, windowMs: number): Promise<number>;
}

export interface FreeTierOptions {
  /** Free requests per IP per hour for visitors without a badge. */
  perHour: number;
  counter?: FreeTierCounter;
  windowMs?: number;
}

export interface DoorOptions {
  engine: DoorEngine;
  /** Price in microCCD (1 CCD = 1,000,000). */
  priceMicroCcd: string | number | bigint;
  payTo: string;
  mode?: Mode;
  /** Free tier for unbadged visitors. `false` (default) means unbadged requests go to the door and are refused. */
  freeTier?: FreeTierOptions | false;
  trustedRegistries?: string[];
  onDecision?: (d: Decision) => void | Promise<void>;
  /** Label on receipts, e.g. "api" or "demo:badged". */
  source?: string;
}

export function hasAgentCredentials(h: Record<string, string | undefined>): boolean {
  return !!(h["x-agent-badge"] || h["x-agent-card"] || h["payment-signature"] || h["x-payment"] || h["x-herald-pass"]);
}

function laneOf(status: number): Lane {
  return status === 200 ? "fast" : status === 402 ? "payment_required" : status === 403 ? "refused" : status === 429 ? "throttled" : status === 404 ? "not_found" : "unavailable";
}

export class MemoryFreeTierCounter implements FreeTierCounter {
  private m = new Map<string, { start: number; n: number }>();
  async hit(key: string, windowMs: number) {
    const now = Date.now();
    const start = now - (now % windowMs);
    const e = this.m.get(key);
    const n = e && e.start === start ? e.n + 1 : 1;
    this.m.set(key, { start, n });
    return n;
  }
}

export function heraldDoor(opts: DoorOptions) {
  const mode: Mode = opts.mode ?? "enforce";
  const price = String(opts.priceMicroCcd);
  const source = opts.source ?? "api";

  async function decide(resource: Resource, res: DoorResponse, badge: string | null, reasons: string[]): Promise<DoorResponse> {
    res.headers["x-herald-lane"] = res.lane;
    res.headers["x-herald-mode"] = mode;
    if (opts.onDecision) {
      try {
        await opts.onDecision({ at: new Date().toISOString(), resource: resource.name, lane: res.lane, status: res.status, badge, reasons, mode });
      } catch {
        /* a logging failure never changes the answer */
      }
    }
    return res;
  }

  async function handle(req: DoorRequest, resource: Resource, sourceOverride?: string): Promise<DoorResponse> {
    const h = req.headers;
    const r = await opts.engine.knock({
      resource: resource.name,
      description: resource.description,
      url: req.url,
      headers: h,
      payTo: opts.payTo,
      priceMicroCcd: price,
      produce: resource.produce,
      source: sourceOverride ?? source,
      trustedRegistries: opts.trustedRegistries,
    });
    const b = r.body as { badge?: string | null; reasons?: string[] };
    return decide(resource, { status: r.status, headers: { ...r.headers }, body: r.body, lane: laneOf(r.status) }, b.badge ?? null, b.reasons ?? []);
  }

  type Resolver<Ctx> = (req: Request, ctx: Ctx) => Promise<Resource | null> | Resource | null;

  /** Next.js App Router: `export const GET = door.next((req, ctx) => resource)`. */
  function next<Ctx>(resolve: Resolver<Ctx>) {
    return async (req: Request, ctx: Ctx): Promise<Response> => {
      const resource = await resolve(req, ctx);
      if (!resource) return Response.json({ error: "not_found", message: "No such resource." }, { status: 404 });
      const headers: Record<string, string | undefined> = {};
      req.headers.forEach((v, k) => (headers[k.toLowerCase()] = v));
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
      const r = await handle({ url: req.url, headers, ip }, resource);
      return Response.json(r.body, {
        status: r.status,
        headers: { ...r.headers, "access-control-allow-origin": "*", "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-Herald-Lane, X-Herald-Pass, Retry-After" },
      });
    };
  }

  interface ExpressReq {
    headers: Record<string, string | string[] | undefined>;
    protocol?: string;
    originalUrl?: string;
    url?: string;
    ip?: string;
    get?(name: string): string | undefined;
  }
  interface ExpressRes {
    status(code: number): ExpressRes;
    set(headers: Record<string, string>): ExpressRes;
    json(body: unknown): unknown;
  }

  /** Express-style middleware: `app.get("/articles/:slug", door.express(req => resource))`. */
  function express(resolve: (req: ExpressReq) => Promise<Resource | null> | Resource | null) {
    return async (req: ExpressReq, res: ExpressRes, nextFn?: (e?: unknown) => void) => {
      try {
        const resource = await resolve(req);
        if (!resource) return res.status(404).json({ error: "not_found", message: "No such resource." });
        const headers: Record<string, string | undefined> = {};
        for (const [k, v] of Object.entries(req.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
        const host = req.get?.("host") ?? headers.host ?? "localhost";
        const url = `${req.protocol ?? "https"}://${host}${req.originalUrl ?? req.url ?? "/"}`;
        const r = await handle({ url, headers, ip: req.ip ?? "unknown" }, resource);
        return res.status(r.status).set(r.headers).json(r.body);
      } catch (e) {
        if (nextFn) return nextFn(e);
        throw e;
      }
    };
  }

  return { handle, next, express, mode };
}

export const internal = { laneOf, hasAgentCredentials };
