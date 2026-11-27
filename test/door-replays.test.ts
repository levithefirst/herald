import { beforeAll, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { passBoughtIn, replayKind } from "@/lib/reasons";
import { FrontDoor } from "@/components/FrontDoor";
import type { Check } from "@/lib/badge";

beforeAll(() => {
  process.env.CONCORDIUM_NETWORK = "testnet";
  delete process.env.DATABASE_URL;
});

async function readStream(r: Response) {
  const text = await r.text();
  return text.split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
}

describe("/door replays (r3(5))", () => {
  it("a demo stranger run writes its replay row, and /api/demo/last.stranger is non-null afterwards", async () => {
    const { POST } = await import("@/app/api/demo/run/route");
    const { GET } = await import("@/app/api/demo/last/route");
    const ev = await readStream(await POST(new Request("https://h/api/demo/run", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.90" }, body: JSON.stringify({ visitor: "stranger" }) })));
    expect(ev.find((e) => e.type === "done")?.status).toBe(200);
    const last = (await (await GET(new Request("https://h/api/demo/last?visitor=stranger"))).json()) as { last: { source: string; checks: Check[] } | null };
    expect(last.last).not.toBeNull();
    expect(last.last!.source).toBe("demo:stranger");
    expect(replayKind(last.last! as never)).toBe("free");
  });

  const passRow = {
    at: "2026-11-27T08:00:00.000Z",
    verdict: "admitted" as const,
    reasons: ["Pass reused (no new payment)."],
    txHash: null,
    explorerUrl: "https://ccdexplorer.io/testnet/transaction/8f1df1a6aa",
    source: "demo:badged",
    checks: [{ step: 8, id: "payment", label: "Payment", status: "pass", detail: "Pass reused, no new payment.", evidence: { pass: "reused", boughtIn: "8f1df1a6aa", ccdexplorer: "https://ccdexplorer.io/testnet/transaction/8f1df1a6aa" } }] as Check[],
  };

  it("a pass-reuse row gives the buying tx", () => {
    expect(passBoughtIn(passRow)).toEqual({ tx: "8f1df1a6aa", url: "https://ccdexplorer.io/testnet/transaction/8f1df1a6aa" });
    expect(passBoughtIn({ checks: [] })).toBeNull();
  });

  it("the front page's pass-reuse replay renders 'Pass bought in tx 8f1df1a6…' with its link", () => {
    const html = renderToStaticMarkup(createElement(FrontDoor, { initial: { last: { badged: passRow }, stats: { admitted: 1, refused: 0, lastKnockAt: null } } } as Parameters<typeof FrontDoor>[0] as never));
    expect(html).toContain("Pass bought in tx");
    expect(html).toContain('href="https://ccdexplorer.io/testnet/transaction/8f1df1a6aa"');
    expect(html).toContain("8f1df1a6…");
  });
});
