import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkNetwork, mainnetFreeCheck, MAINNET_PERSON_SKIP } from "@/lib/mainnetcheck";
import { fakeDeps, VALID } from "./helpers";

/** Every local module mainnetcheck.ts reaches, following relative and @/ imports (type-only imports skipped). */
function reach(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/^import (?!type )[^;]*?from "(\.\/[^"]+|@\/[^"]+)"/gm)) {
    const spec = m[1]!;
    const base = spec.startsWith("@/") ? path.resolve(spec.slice(2)) : path.resolve(path.dirname(file), spec);
    const f = [".ts", ".tsx", "/index.ts"].map((x) => base + x).find(existsSync);
    if (f) reach(f, seen);
  }
  return seen;
}

afterEach(() => {
  delete process.env.HERALD_CHECK_NETWORK;
});

describe("mainnet check, log-only (r3(11))", () => {
  it("flag off means testnet", () => {
    expect(checkNetwork({})).toBe("testnet");
    expect(checkNetwork({ HERALD_CHECK_NETWORK: "" })).toBe("testnet");
    expect(checkNetwork({ HERALD_CHECK_NETWORK: "testnet" })).toBe("testnet");
    expect(checkNetwork({ HERALD_CHECK_NETWORK: "mainnet" })).toBe("mainnet");
  });

  it("can't reach the payment code: no door, x402, wallet, signing or facilitator module in its import graph", () => {
    const files = [...reach(path.resolve("lib/mainnetcheck.ts"))].map((f) => path.relative(process.cwd(), f));
    for (const bad of ["lib/door.ts", "lib/x402.ts", "lib/wallet.ts", "lib/signing.ts", "lib/agentpay.ts", "lib/visitor.ts", "lib/door-deps.ts", "lib/pass.ts"]) expect(files).not.toContain(bad);
  });

  it("a testnet badge under the mainnet check is refused at the registry step, and nothing is quoted", async () => {
    const d = fakeDeps();
    const r = await mainnetFreeCheck(VALID, { registry: d.registry, fetchCard: d.fetchCard });
    expect(r).toMatchObject({ network: "mainnet", logOnly: true, would: "refuse" });
    expect(r.checks.map((c) => c.id)).not.toEqual(expect.arrayContaining(["payment"]));
    expect(r.checks.find((c) => c.id === "registry")?.status).toBe("fail");
    expect(JSON.stringify(r)).not.toMatch(/PAYMENT-REQUIRED|x402|settle/i);
  });

  it("/api/check with the flag on answers 200 log-only JSON, never a 402", async () => {
    process.env.CONCORDIUM_NETWORK = "testnet";
    process.env.HERALD_CHECK_NETWORK = "mainnet";
    process.env.REGISTRY_MCP_URL = "http://127.0.0.1:1/mcp"; // unreachable on purpose: the check fails closed, still no 402
    const { GET } = await import("@/app/api/check/[[...badge]]/route");
    const res = await GET(new Request("https://h/api/check?badge=" + VALID), { params: Promise.resolve({}) });
    delete process.env.REGISTRY_MCP_URL;
    expect(res.status).toBe(200);
    expect(res.headers.get("payment-required")).toBeNull();
    expect(await res.json()).toMatchObject({ network: "mainnet", logOnly: true });
  });

  it("the person step says plainly that it isn't run on mainnet", () => {
    expect(MAINNET_PERSON_SKIP).toMatch(/^Not checked on mainnet/);
  });
});
