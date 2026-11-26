/**
 * Demo runner limits, so the button can't drain the testnet accounts:
 * per-IP 10 runs/hour (in memory, IP hashed, never stored) and a daily cap across everyone.
 */
import { createHash } from "node:crypto";
import { receipts } from "./receipts";

const PER_IP_PER_HOUR = Number(process.env.DEMO_RUNS_PER_IP_PER_HOUR || 10);
export const DAILY_CAP = Number(process.env.DEMO_DAILY_CAP || 150);
const hits = new Map<string, number[]>();
let memDaily: { day: string; n: number } = { day: "", n: 0 };

export function ipKey(req: Request): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`herald-rl:${ip}`).digest("hex").slice(0, 16);
}

export async function checkLimit(key: string): Promise<{ ok: true; remainingHour: number; remainingToday: number } | { ok: false; reason: string; retryAfter: number }> {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 3600_000);
  if (list.length >= PER_IP_PER_HOUR) {
    return { ok: false, reason: `That's ${PER_IP_PER_HOUR} runs this hour from your connection. Try again later.`, retryAfter: Math.ceil((3600_000 - (now - list[0]!)) / 1000) };
  }
  const today = new Date().toISOString().slice(0, 10);
  let used: number;
  try {
    const store = receipts();
    used = store.persisted ? await store.countSince(`${today}T00:00:00.000Z`, "demo:") : memDaily.day === today ? memDaily.n : 0;
  } catch {
    used = memDaily.day === today ? memDaily.n : 0;
  }
  if (used >= DAILY_CAP) return { ok: false, reason: `The demo hit today's cap of ${DAILY_CAP} runs. It resets at midnight UTC.`, retryAfter: 3600 };
  list.push(now);
  hits.set(key, list);
  memDaily = memDaily.day === today ? { day: today, n: memDaily.n + 1 } : { day: today, n: 1 };
  return { ok: true, remainingHour: PER_IP_PER_HOUR - list.length, remainingToday: DAILY_CAP - used - 1 };
}

/** Per-IP fixed-window limits per API family. Neon-backed (survives cold starts); IPs are hashed, never stored. */
export const API_LIMITS: Record<string, { perWindow: number; windowMs: number }> = {
  door: { perWindow: 60, windowMs: 60_000 },
  crawl: { perWindow: 60, windowMs: 60_000 },
  mcp: { perWindow: 60, windowMs: 60_000 },
  id: { perWindow: 20, windowMs: 60_000 },
  llm: { perWindow: 5, windowMs: 3600_000 },
};

export async function apiLimit(req: Request, scope: keyof typeof API_LIMITS): Promise<{ ok: true } | { ok: false; reason: string; retryAfter: number }> {
  const { hashKey, hitWindow } = await import("./counters");
  const l = API_LIMITS[scope]!;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  let n: number;
  try {
    n = await hitWindow(hashKey(`rl-${scope}`, ip), l.windowMs);
  } catch {
    return { ok: true };
  }
  if (n <= l.perWindow) return { ok: true };
  const now = Date.now();
  return { ok: false, reason: `Too many requests to ${scope} from your address. Slow down.`, retryAfter: Math.max(1, Math.ceil((l.windowMs - (now % l.windowMs)) / 1000)) };
}

export function limited(r: { reason: string; retryAfter: number }, extraHeaders: Record<string, string> = {}) {
  return Response.json({ error: "rate_limited", message: r.reason, retryAfter: r.retryAfter }, { status: 429, headers: { "retry-after": String(r.retryAfter), ...extraHeaders } });
}
