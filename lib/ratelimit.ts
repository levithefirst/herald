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
