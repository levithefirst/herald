import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAINNET, TESTNET, mainnetBlockers, networkProfile } from "@/lib/network";
import { loadConfig, TESTNET_CHAIN, TESTNET_REGISTRY, TESTNET_CIS8 } from "@/lib/config";

const FUNDED = { HERALD_NETWORK: "mainnet", HERALD_MAINNET_ENABLED: "true", FACILITATOR_SPONSOR_ADDRESS: "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X", FACILITATOR_SPONSOR_WALLET_EXPORT_B64: "ZHVtbXk=", HERALD_SPONSOR_FUNDED_CCD: "2000" };

describe("HERALD_NETWORK (r2f(5))", () => {
  it("flag off means testnet, matching the constants the app uses", () => {
    for (const env of [{}, { HERALD_NETWORK: "" }, { HERALD_NETWORK: "testnet" }, { HERALD_NETWORK: "TESTNET" }]) expect(networkProfile(env)).toBe(TESTNET);
    expect(TESTNET.chain).toBe(TESTNET_CHAIN);
    expect(TESTNET.registry).toEqual(TESTNET_REGISTRY);
    expect(TESTNET.cis8).toEqual(TESTNET_CIS8);
  });

  it("mainnet refuses to start without the flag and a funded sponsor, and says what's missing", () => {
    expect(() => networkProfile({ HERALD_NETWORK: "mainnet" })).toThrow(/HERALD_MAINNET_ENABLED is not true.*no FACILITATOR_SPONSOR_ADDRESS.*no sponsor wallet export.*HERALD_SPONSOR_FUNDED_CCD/);
    expect(mainnetBlockers({ ...FUNDED, HERALD_SPONSOR_FUNDED_CCD: "0" })).toEqual(["HERALD_SPONSOR_FUNDED_CCD (the CCD the sponsor was funded with) is not set"]);
    expect(() => networkProfile({ HERALD_NETWORK: "devnet" })).toThrow(/testnet or mainnet/);
    expect(networkProfile(FUNDED)).toBe(MAINNET);
  });

  it("the app never boots on mainnet in this build, even with every check passing", () => {
    expect(() => loadConfig({ ...FUNDED })).toThrow(/switched off in this build/);
    expect(() => loadConfig({ HERALD_NETWORK: "mainnet" })).toThrow(/Refusing mainnet/);
    expect(loadConfig({}).chain).toBe(TESTNET_CHAIN);
  });

  it("the mainnet profile matches what contract_info returned (evidence file)", () => {
    const ev = readFileSync("docs/evidence/mainnet-registry-2026-11-27.md", "utf8");
    expect(ev).toContain("**match**");
    expect(ev).toContain(`\`<${MAINNET.registry.index},0>\``);
    expect(ev).toContain(`\`<${MAINNET.cis8.index},0>\``);
  });
});
