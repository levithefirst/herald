import { describe, expect, it } from "vitest";
import { loadConfig, parseTrustedRegistries } from "@/lib/config";

describe("config", () => {
  it("defaults to testnet and the testnet registry", () => {
    const c = loadConfig({});
    expect(c.CONCORDIUM_NETWORK).toBe("testnet");
    expect(c.trustedRegistries).toEqual([{ index: 12802n, subindex: 0n }]);
    expect(c.HERALD_PRICE_MICROCCD).toBe(7_000_000n);
  });
  it("refuses to boot on mainnet", () => {
    expect(() => loadConfig({ CONCORDIUM_NETWORK: "mainnet" })).toThrow(/only runs on Concordium testnet/);
  });
  it("parses several trusted registries", () => {
    expect(parseTrustedRegistries("12802,0; 99,1")).toEqual([
      { index: 12802n, subindex: 0n },
      { index: 99n, subindex: 1n },
    ]);
    expect(() => parseTrustedRegistries("abc")).toThrow();
  });
  it("never echoes secret values in errors", () => {
    try {
      loadConfig({ CONCORDIUM_NETWORK: "mainnet", DATABASE_URL: "postgres://u:supersecretvalue@h/db" }); // check-secrets:allow (dummy)
    } catch (e) {
      expect(String(e)).not.toContain("supersecretvalue");
    }
  });
});
