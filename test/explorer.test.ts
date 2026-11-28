import { describe, expect, it } from "vitest";
import { tokenAddressFromBase58 } from "@concordium/web-sdk";
import { ACCOUNT_RE, decodeBadge, explorerAccount, explorerBadge, explorerInstance, explorerTx, TX_RE } from "@/lib/explorer";

describe("CCDExplorer deep links", () => {
  it("decodes badges exactly like the SDK", () => {
    for (const b of ["JyP9YVUwEXJHHMVD1FZNJ", "JyP9Yc3ppgHrG6uzTNRAd", "JyP9YWaRAYoD7Uj4rKAsi", "JyP9YUPTJVoMTEFUo5pVZ", "JyP9YSCVSSoVnymrwPth6"]) {
      const sdk = tokenAddressFromBase58(b);
      expect(decodeBadge(b)).toEqual({ index: sdk.contract.index, subindex: sdk.contract.subindex, tokenIdHex: sdk.id });
    }
  });
  it("builds the verified URL patterns", () => {
    expect(explorerBadge("JyP9YVUwEXJHHMVD1FZNJ")).toBe("https://ccdexplorer.io/testnet/token/12802/0/f405000000000000");
    expect(explorerBadge("ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:JyP9YVUwEXJHHMVD1FZNJ")).toBe("https://ccdexplorer.io/testnet/token/12802/0/f405000000000000");
    expect(explorerBadge("not-a-badge!")).toBeNull();
    expect(explorerInstance(12802, 0)).toBe("https://ccdexplorer.io/testnet/instance/12802/0");
    expect(explorerAccount("3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X").ccdexplorer).toBe("https://ccdexplorer.io/testnet/account/3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X");
    expect(explorerTx("ab".repeat(32)).ccdexplorer).toBe(`https://ccdexplorer.io/testnet/transaction/${"ab".repeat(32)}`);
    expect(ACCOUNT_RE.test("3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X")).toBe(true);
    expect(TX_RE.test("ab".repeat(32))).toBe(true);
  });
});
