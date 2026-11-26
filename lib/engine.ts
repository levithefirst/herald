/** Herald's engine for @herald/door: the real door (lib/door.ts) and the free checks (lib/badge.ts). */
import type { DoorEngine } from "@herald/door";
import { knock, type DoorDeps } from "./door";
import { runFreeChecks, type Check } from "./badge";
import { badgeDeps } from "./deps";
import { doorDeps } from "./door-deps";

export function heraldEngine(opts: { deps?: () => DoorDeps; onCheck?: (c: Check) => void | Promise<void> } = {}): DoorEngine {
  return {
    async knock(k) {
      const base = (opts.deps ?? doorDeps)();
      const deps = k.trustedRegistries?.length ? { ...base, badge: badgeDeps(k.trustedRegistries) } : base;
      const r = await knock(
        { resource: k.resource, url: k.url, headers: k.headers, source: k.source, terms: { payTo: k.payTo, priceMicroCcd: k.priceMicroCcd, priceAsset: k.priceAsset, description: k.description, produce: k.produce } },
        deps,
        opts.onCheck,
      );
      return { status: r.status, headers: r.headers, body: r.body };
    },
    async check(headers, trusted) {
      const v = await runFreeChecks({ badge: headers["x-agent-badge"], cardUrl: headers["x-agent-card"] }, opts.deps ? opts.deps().badge : badgeDeps(trusted));
      return { badge: v.badge, passed: v.passed, reasons: v.reasons, failedStep: v.checks.find((c) => c.status === "fail")?.step ?? null };
    },
  };
}
