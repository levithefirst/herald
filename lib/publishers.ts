/**
 * Publishers behind Herald's door. Each entry in HERALD_PUBLISHERS (JSON array) gets a reverse-proxy door at
 * /api/p/<id>/<path>: admitted requests are forwarded to the publisher's origin and its body is returned,
 * refused or unpaid requests never reach the origin. Receipts carry the publisher's id, and payments go to
 * the publisher's own payTo. Onboarding a publisher is one env entry, no code.
 *
 * The Dispatch (my own dev log, run as a publisher so you can try the door) is the built-in entry "dispatch",
 * served in-process (origin "internal:dispatch") so its articles have no open origin to bypass the door.
 */
import { PublisherEntry, validOrigin } from "./publisherschema";
export { validOrigin } from "./publisherschema";
import { heraldDoor, type Decision, type DoorEngine, type Mode, type Resource } from "@herald/door";
import { bumpCounter, hashKey, hitWindow } from "./counters";
import { article } from "./articles";
import { articleResource, doorMode, freeTierPerHour, publisherPayTo } from "./crawl";
import { priceAsset, priceMicroCcd } from "./x402";

export const DISPATCH_ID = "dispatch";
export const DISPATCH_LABEL = "My own dev log, run as a publisher so you can try the door. It's not a customer.";

export type Publisher = import("zod").z.output<typeof PublisherEntry> & {
  /** Built-in entries only: a banner, and the door never takes a payment (402 quote only). */
  quoteOnly?: string;
};

export const EURR_ID = "dispatch-eurr";
export const EURR_BANNER = "Quote only: Concordium hasn't issued testnet EURR to Herald yet.";

export function eurrEnabled(env: Record<string, string | undefined> = process.env) {
  return env.HERALD_EURR_ENABLED === "true";
}

/** The Dispatch priced in EURR (6 decimals). Until HERALD_EURR_ENABLED=true it returns a real 402 and never settles. */
export function eurrEntry(env: Record<string, string | undefined> = process.env): Publisher {
  const price = /^\d{1,15}$/.test(env.HERALD_EURR_PRICE_ATOMIC ?? "") ? env.HERALD_EURR_PRICE_ATOMIC! : "100000";
  return {
    id: EURR_ID,
    name: "The Herald Dispatch (priced in EURR)",
    origin: "internal:dispatch",
    payTo: publisherPayTo(),
    price,
    mode: "enforce",
    freeTier: 0,
    asset: "EURR",
    ...(eurrEnabled(env) ? {} : { quoteOnly: EURR_BANNER }),
  };
}

export function dispatchEntry(): Publisher {
  return {
    id: DISPATCH_ID,
    name: "The Herald Dispatch",
    origin: "internal:dispatch",
    payTo: publisherPayTo(),
    price: priceMicroCcd(),
    mode: doorMode(),
    freeTier: freeTierPerHour(),
    asset: priceAsset(),
  };
}

/** Parses HERALD_PUBLISHERS. Bad entries are skipped with a one-line warning (never logged in full). The Dispatch is always there. */
export function parsePublishers(raw: string | undefined, warn: (m: string) => void = (m) => console.warn(m)): Publisher[] {
  const out: Publisher[] = [];
  if (raw?.trim()) {
    let list: unknown;
    try {
      list = JSON.parse(raw);
    } catch {
      warn("[publishers] HERALD_PUBLISHERS is not JSON; only the Dispatch is served");
      list = [];
    }
    for (const [i, e] of (Array.isArray(list) ? list : []).entries()) {
      const p = PublisherEntry.safeParse(e);
      if (!p.success || !validOrigin(p.data.origin) || out.some((x) => x.id === p.data.id)) {
        warn(`[publishers] entry ${i} skipped (bad field, origin or duplicate id)`);
        continue;
      }
      out.push(p.data);
    }
  }
  if (!out.some((p) => p.id === EURR_ID)) out.unshift(eurrEntry());
  if (!out.some((p) => p.id === DISPATCH_ID)) out.unshift(dispatchEntry());
  return out;
}

export function publishers(): Publisher[] {
  return parsePublishers(process.env.HERALD_PUBLISHERS);
}

export function publisher(id: string): Publisher | null {
  return publishers().find((p) => p.id === id) ?? null;
}

const MAX_BODY = 1_000_000;
const ORIGIN_TIMEOUT_MS = 10_000;

/** Joins the path onto the origin without ever leaving it (no "..", no absolute URLs, no redirects followed). */
export function originUrl(origin: string, path: string[], search = ""): URL | null {
  if (path.some((s) => s === ".." || s === "." || s.includes("\\") || /%2f|%5c/i.test(s))) return null;
  const base = new URL(origin.endsWith("/") ? origin : origin + "/");
  const u = new URL(path.map(encodeURIComponent).join("/") + search, base);
  return u.origin === base.origin && u.pathname.startsWith(base.pathname) ? u : null;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Fetches from the publisher's origin. Never throws: a dead origin becomes an error body the agent can read. */
export async function fetchOrigin(p: Publisher, url: URL, fetchImpl: FetchLike = fetch): Promise<Record<string, unknown>> {
  try {
    const r = await fetchImpl(url.toString(), {
      headers: { accept: "application/json, text/*;q=0.9", "x-herald-publisher": p.id },
      redirect: "manual",
      signal: AbortSignal.timeout(ORIGIN_TIMEOUT_MS),
    });
    if (r.status >= 300) return { publisher: p.name, error: "origin_error", message: `The publisher's site answered ${r.status}.`, originStatus: r.status };
    const text = await r.text();
    if (text.length > MAX_BODY) return { publisher: p.name, error: "origin_too_large", message: "The publisher's page is over 1 MB." };
    const ct = r.headers.get("content-type") ?? "";
    if (ct.includes("json")) {
      try {
        return { publisher: p.name, path: url.pathname, content: JSON.parse(text) };
      } catch {}
    }
    return { publisher: p.name, path: url.pathname, contentType: ct || null, text };
  } catch {
    return { publisher: p.name, error: "origin_unavailable", message: "The publisher's site didn't answer. If you paid, your pass covers a retry." };
  }
}

/** The resource for one request. Null when the path can't be served (404 before any door work). */
export function publisherResource(p: Publisher, path: string[], search = "", fetchImpl: FetchLike = fetch): Resource | null {
  if (p.origin === "internal:dispatch") {
    const a = path.length === 1 ? article(path[0]!) : null;
    if (!a) return null;
    const r = articleResource(a);
    // Other entries on the same articles (the EURR door) get their own resource family, so passes don't cross.
    return p.id === DISPATCH_ID ? r : { ...r, name: `p.${p.id}:${a.slug}`, description: `${p.name}: "${a.title}"` };
  }
  if (p.origin.startsWith("internal:")) return null;
  const url = originUrl(p.origin, path, search);
  if (!url) return null;
  const rel = url.pathname.slice(new URL(p.origin.endsWith("/") ? p.origin : p.origin + "/").pathname.length) || "/";
  return {
    name: `p.${p.id}:${rel}`.slice(0, 200),
    description: `${p.name}: ${rel}`,
    produce: () => fetchOrigin(p, url, fetchImpl),
    // The free tier's teaser is cut from the origin's page: title line and the first 400 characters.
    teaser: async () => {
      const full = await fetchOrigin(p, url, fetchImpl);
      const t = typeof full.text === "string" ? full.text : JSON.stringify(full.content ?? full);
      return { publisher: p.name, path: rel, teaser: t.slice(0, 400), fullText: "Badged agents get the full page in the fast lane." };
    },
  };
}

export async function countPublisherDecision(p: Publisher, d: Decision) {
  // A badge-less 403 comes from the engine, which already counted it (lib/door.ts writeOrCount).
  if (d.lane === "refused" && d.badge === null && d.badgeValid === null) return;
  const verdict = d.badgeValid === null ? "no_badge" : d.badgeValid ? "valid_badge" : "invalid_badge";
  await bumpCounter(p.id === DISPATCH_ID ? "crawl" : `p.${p.id}`, d.lane, verdict);
}

export function publisherDoor(p: Publisher, engine: DoorEngine, opts: { counter?: { hit(key: string, windowMs: number): Promise<number> }; onDecision?: (d: Decision) => void | Promise<void>; mode?: Mode } = {}) {
  return heraldDoor({
    engine,
    priceMicroCcd: p.price,
    asset: p.asset,
    payTo: p.payTo,
    mode: opts.mode ?? p.mode,
    freeTier: p.freeTier > 0 ? { perHour: p.freeTier, counter: opts.counter ?? { hit: (key, windowMs) => hitWindow(hashKey(`free:${p.id}`, key), windowMs) } } : false,
    onDecision: opts.onDecision ?? ((d) => countPublisherDecision(p, d)),
    source: `publisher:${p.id}`,
  });
}

const PAYMENT_HEADERS = ["payment-signature", "x-payment", "x-herald-pass"];

/** The price as a judge reads it: "0.1" EURR (6 decimals), plus the atomic amount and the payee. */
export function quoteOf(p: Publisher): { asset: string; amount: string; amountAtomic: string; payTo: string; quoteOnly: boolean } {
  const n = Number(p.price) / 1e6;
  return { asset: p.asset, amount: String(Number.isInteger(n) ? n : Number(n.toFixed(6))), amountAtomic: p.price, payTo: p.payTo, quoteOnly: !!p.quoteOnly };
}

/**
 * One request to a publisher door, as a Response. A quote-only entry answers with the real 402 plus a banner,
 * and refuses any payment or pass before the engine sees it, so it can never settle.
 */
export async function handlePublisherRequest(req: Request, p: Publisher, engine: DoorEngine, path: string[], fetchImpl: FetchLike = fetch): Promise<Response> {
  const cors = { "access-control-allow-origin": "*", "access-control-expose-headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-Herald-Lane, X-Herald-Pass, X-Herald-Quote-Only, Retry-After" };
  if (p.quoteOnly && PAYMENT_HEADERS.some((h) => req.headers.has(h))) {
    return Response.json(
      { error: "quote_only", banner: p.quoteOnly, message: `${p.quoteOnly} This door only quotes a price; it won't take a payment.` },
      { status: 403, headers: { ...cors, "x-herald-quote-only": "true" } },
    );
  }
  const search = new URL(req.url).search;
  const res = await publisherDoor(p, engine).next(async () => publisherResource(p, path, search, fetchImpl))(req, {});
  if (!p.quoteOnly) return res;
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const headers = new Headers(res.headers);
  headers.set("x-herald-quote-only", "true");
  // The quote is shown to everyone, badge or not; the real x402 402 still needs a badge first.
  const quote = quoteOf(p);
  headers.set("x-herald-quote-asset", quote.asset);
  headers.set("x-herald-quote-amount", quote.amount);
  headers.set("x-herald-quote-payto", quote.payTo);
  const noBadge = !req.headers.has("x-agent-badge") && !req.headers.has("x-agent-card");
  return Response.json(
    { banner: p.quoteOnly, quoteOnly: true, quote, ...(noBadge ? { needsBadge: "A badge is needed before the 402: send X-Agent-Badge to get the real x402 payment terms. Payment stays refused until EURR is enabled." } : {}), ...body },
    { status: res.status, headers },
  );
}
