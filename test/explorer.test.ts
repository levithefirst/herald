import { describe, expect, it } from "vitest";
import { tokenAddressFromBase58 } from "@concordium/web-sdk";
import { ACCOUNT_RE, decodeBadge, explorerAccount, explorerBadge, explorerInstance, explorerTx, TX_RE } from "@/lib/explorer";
import { explorerFor, linkifyChainValues } from "@/lib/explorer";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Chain, ExplorerLink } from "@/components/Explorer";
import { BadgeLine } from "@/components/BadgeLine";
import { Markdown } from "@/components/Markdown";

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


describe("explorer links next to chain values (judge fix 2)", () => {
  it("detects every kind, and nothing else", () => {
    expect(explorerFor("ab".repeat(32))?.kind).toBe("tx");
    expect(explorerFor("4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6")?.kind).toBe("account");
    expect(explorerFor("<12802,0>")).toEqual({ url: "https://ccdexplorer.io/testnet/instance/12802/0", kind: "contract", network: "testnet" });
    expect(explorerFor("<10082,0>")?.url).toBe("https://ccdexplorer.io/mainnet/instance/10082/0");
    expect(explorerFor("JyP9YWaRAYoD7Uj4rKAsi")?.kind).toBe("badge");
    for (const x of ["crawl:payer-binding", "hello world", "7 CCD", "0x45108612cde210a3f6af973a2b9bc0200ea003fb"]) expect(explorerFor(x)).toBeNull();
  });
  it("renders a link beside the value", () => {
    expect(renderToStaticMarkup(createElement(ExplorerLink, { value: "JyP9YVUwEXJHHMVD1FZNJ" }))).toContain('href="https://ccdexplorer.io/testnet/token/12802/0/f405000000000000"');
    expect(renderToStaticMarkup(createElement(ExplorerLink, { value: "not chain" }))).toBe("");
    expect(renderToStaticMarkup(createElement(Chain, { value: "ab".repeat(32), short: true }))).toContain("CCDExplorer ↗");
    const line = renderToStaticMarkup(createElement(BadgeLine, { badge: "JyP9YVUwEXJHHMVD1FZNJ", checks: [{ id: "registry", evidence: { contract: "<12802,0>" } }] }));
    expect(line.match(/CCDExplorer ↗/g)).toHaveLength(2);
  });
  it("links chain values in our Markdown pages (/agents, /go-live)", () => {
    expect(linkifyChainValues("<p>Registry <code>&lt;12802,0&gt;</code> and <code>pnpm build</code></p>")).toBe('<p>Registry <code>&lt;12802,0&gt;</code> <a class="xlink" href="https://ccdexplorer.io/testnet/instance/12802/0" target="_blank" rel="noreferrer" title="View on CCDExplorer">CCDExplorer ↗</a> and <code>pnpm build</code></p>');
    expect(renderToStaticMarkup(createElement(Markdown, { source: "The registry `<12802,0>`." }))).toContain("ccdexplorer.io/testnet/instance/12802/0");
  });
});
