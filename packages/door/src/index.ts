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
  /** Asset of the price: "CCD" (default) or a protocol-level token id such as "EURR". */
  priceAsset?: string;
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
  /** true: the badge passed the free checks; false: a badge was shown and failed; null: no badge. */
  badgeValid: boolean | null;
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
  /** "CCD" (default) or a protocol-level token such as "EURR"; the price is then in that token's atomic units. */
  asset?: string;
  payTo: string;
  mode?: Mode;
  /** Free tier for unbadged visitors. `false` (default) means unbadged requests go to the door and are refused. */
  freeTier?: FreeTierOptions | false;
  trustedRegistries?: string[];
  onDecision?: (d: Decision) => void | Promise<void>;
  /** Label on receipts, e.g. "api" or "demo:badged". */
  source?: string;
}

/** Check ids of the paid part of the door; a refusal there still means the badge itself was fine. */
const PAYMENT_STEPS = new Set(["payment", "payer", "settle"]);

/**
 * The client's IP for free-tier counting. Vercel sets x-vercel-forwarded-for and x-real-ip itself; the first
 * x-forwarded-for hop is only a fallback for other hosts, since a client can put anything there.
 */
export function clientIp(get: (name: string) => string | null | undefined): string {
  const v = get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  return v || get("x-real-ip")?.trim() || get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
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

/** The parts of an Express (or Express-like) request the door reads. */
export interface ExpressReq {
  headers: Record<string, string | string[] | undefined>;
  protocol?: string;
  originalUrl?: string;
  url?: string;
  ip?: string;
  get?(name: string): string | undefined;
}

/** The parts of an Express response the door writes. */
export interface ExpressRes {
  status(code: number): ExpressRes;
  set(headers: Record<string, string>): ExpressRes;
  json(body: unknown): unknown;
}

export function heraldDoor(opts: DoorOptions) {
  const mode: Mode = opts.mode ?? "enforce";
  const price = String(opts.priceMicroCcd);
  const source = opts.source ?? "api";

  const freeTier = opts.freeTier || null;
  const counter = freeTier ? (freeTier.counter ?? new MemoryFreeTierCounter()) : null;
  const windowMs = freeTier?.windowMs ?? 3600_000;

  async function decide(resource: Resource, res: DoorResponse, badge: string | null, badgeValid: boolean | null, reasons: string[]): Promise<DoorResponse> {
    res.headers["x-herald-lane"] = res.lane;
    res.headers["x-herald-mode"] = mode;
    if (opts.onDecision) {
      try {
        await opts.onDecision({ at: new Date().toISOString(), resource: resource.name, lane: res.lane, status: res.status, badge, badgeValid, reasons, mode });
      } catch {
        /* a logging failure never changes the answer */
      }
    }
    return res;
  }

  /** Fast lane explanation sent with the free tier's 429. */
  function fastLaneHelp(retryAfter: number) {
    return {
      error: "free_tier_used",
      message: `That's the free tier for this hour (${freeTier?.perHour} requests). Come back in ${Math.ceil(retryAfter / 60)} minutes, or take the fast lane.`,
      fastLane: {
        how: "Send X-Agent-Badge with a Verified by Concordium badge. Herald checks the badge, then asks for an x402 payment from the badge's agentWallet. Paid requests get the full content.",
        price: { amountAtomic: price, asset: opts.asset ?? "CCD" },
        register: "/agents",
      },
      retryAfter,
    };
  }

  async function handle(req: DoorRequest, resource: Resource, sourceOverride?: string): Promise<DoorResponse> {
    const h = req.headers;
    const badged = hasAgentCredentials(h);

    // Log-only: never block. Run the free checks on any badge, record what would have happened, serve the content.
    if (mode === "log-only") {
      let badgeValid: boolean | null = null;
      let badge: string | null = null;
      let reasons: string[] = [];
      if (h["x-agent-badge"] || h["x-agent-card"]) {
        try {
          const c = await opts.engine.check(h, opts.trustedRegistries);
          badgeValid = c.passed;
          badge = c.badge;
          reasons = c.reasons;
        } catch {
          badgeValid = null;
        }
      }
      const res: DoorResponse = { status: 200, headers: { "x-herald-would": badgeValid === null ? "free" : badgeValid ? "fast" : "refuse" }, body: await resource.produce(), lane: "log" };
      return decide(resource, res, badge, badgeValid, reasons);
    }

    // No badge and a free tier: teaser while it lasts, then a 429 that explains the fast lane.
    if (!badged && freeTier && counter) {
      const n = await counter.hit(`${resource.name.split(":")[0]}|${req.ip}`, windowMs);
      if (n <= freeTier.perHour) {
        const body = resource.teaser ? await resource.teaser() : { message: "Free tier." };
        const res: DoorResponse = { status: 200, headers: { "x-herald-free-remaining": String(freeTier.perHour - n) }, body, lane: "free" };
        return decide(resource, res, null, null, []);
      }
      const retryAfter = Math.max(1, Math.ceil((windowMs - (Date.now() % windowMs)) / 1000));
      const res: DoorResponse = { status: 429, headers: { "retry-after": String(retryAfter) }, body: fastLaneHelp(retryAfter), lane: "throttled" };
      return decide(resource, res, null, null, ["free tier used"]);
    }

    // Badge (or no free tier): the full door. A bad badge is refused with the failing step: worse than none.
    const r = await opts.engine.knock({
      resource: resource.name,
      description: resource.description,
      url: req.url,
      headers: h,
      payTo: opts.payTo,
      priceMicroCcd: price,
      priceAsset: opts.asset ?? "CCD",
      produce: resource.produce,
      source: sourceOverride ?? source,
      trustedRegistries: opts.trustedRegistries,
    });
    const b = r.body as { badge?: string | null; reasons?: string[]; checks?: { id?: string; status: string }[] };
    const lane = laneOf(r.status);
    const failedId = b.checks?.find((c) => c.status === "fail")?.id ?? null;
    // A badge counts as valid if it got past the free checks: admitted, asked to pay, or refused only at payment.
    const badgeValid = !badged ? null : lane === "fast" || lane === "payment_required" || (failedId !== null && PAYMENT_STEPS.has(failedId));
    return decide(resource, { status: r.status, headers: { ...r.headers }, body: r.body, lane }, b.badge ?? null, badgeValid, b.reasons ?? []);
  }

  type Resolver<Ctx> = (req: Request, ctx: Ctx) => Promise<Resource | null> | Resource | null;

  /** Next.js App Router: `export const GET = door.next((req, ctx) => resource)`. */
  function next<Ctx>(resolve: Resolver<Ctx>) {
    return async (req: Request, ctx: Ctx): Promise<Response> => {
      const resource = await resolve(req, ctx);
      if (!resource) return Response.json({ error: "not_found", message: "No such resource." }, { status: 404 });
      const headers: Record<string, string | undefined> = {};
      req.headers.forEach((v, k) => (headers[k.toLowerCase()] = v));
      const ip = clientIp((n) => req.headers.get(n));
      const r = await handle({ url: req.url, headers, ip }, resource);
      return Response.json(r.body, {
        status: r.status,
        headers: { ...r.headers, "access-control-allow-origin": "*", "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-Herald-Lane, X-Herald-Pass, Retry-After" },
      });
    };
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

/**
 * An engine for a server that doesn't run Herald itself: the free checks go to Herald's public
 * `GET /api/check?badge=` (no keys, no payment). Enough for log-only mode. For the paid fast lane,
 * put the site behind a Herald publisher door (`/api/p/<id>/...`) instead; `knock` here answers 503.
 */
export function remoteCheckEngine(opts: { base?: string; fetch?: typeof fetch; timeoutMs?: number } = {}): DoorEngine {
  const base = (opts.base ?? "https://useherald.vercel.app").replace(/\/$/, "");
  const f = opts.fetch ?? fetch;
  return {
    async knock() {
      return {
        status: 503,
        headers: {},
        body: { error: "unavailable", message: "This server only runs Herald's free checks (log-only). The paid fast lane runs behind a Herald publisher door." },
      };
    },
    async check(headers) {
      const badge = headers["x-agent-badge"];
      if (!badge) return { badge: null, passed: false, reasons: ["no badge"], failedStep: 1 };
      const r = await f(`${base}/api/check?badge=${encodeURIComponent(badge)}`, { signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) });
      const j = (await r.json()) as { verdict?: string; badge?: string; reasons?: string[]; checks?: { step: number; status: string }[] };
      // "warn" means Herald couldn't confirm right now: unknown, not a refusal.
      if (j.verdict !== "pass" && j.verdict !== "refused") throw new Error("not confirmed right now");
      return { badge: j.badge ?? badge, passed: j.verdict === "pass", reasons: j.reasons ?? [], failedStep: j.checks?.find((c) => c.status === "fail")?.step ?? null };
    },
  };
}
