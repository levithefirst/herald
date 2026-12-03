import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { attackMarkdown, outOf, score, totals, type Attempt, type AttackRun } from "@/lib/attacks";
import { AttackTable } from "@/components/AttackTable";
import { paidBadgeSvg } from "@/lib/paidbadge";
import { GET as paidSvg } from "@/app/api/paid-admissions.svg/route";
import { GET as stats } from "@/app/api/stats/route";

const run = JSON.parse(readFileSync("docs/attacks.json", "utf8")) as AttackRun;
const read = (f: string) => readFileSync(f, "utf8");

const at = (n: number, o: Partial<Attempt>): Attempt => ({ n, request: { method: "GET", path: "/x", headers: [], note: "" }, status: 403, admitted: false, blocked: true, error: null, reason: null, ms: 1, ...o });

describe("scoring", () => {
  it("counts blocked out of completed attempts; an errored attempt is neither blocked nor admitted", () => {
    const s = score({ attempts: [at(1, {}), at(2, { status: 200, admitted: true, blocked: false }), at(3, { status: 429, blocked: false, error: "HTTP 429" })] });
    expect(s).toEqual({ blocked: 1, attempts: 2, errors: 1 });
    expect(outOf(s)).toBe("1 of 2");
  });
});

describe("docs/attacks.json is the raw result of the real run", () => {
  it("five attacks, three attempts each, against both gates, on testnet", () => {
    expect(run.meta.network).toBe("testnet");
    expect(run.meta.runsPerAttack).toBe(3);
    expect(run.attacks.map((a) => a.id)).toEqual(["no-badge", "revoked", "stolen-proof", "fake-payment", "owner-mismatch"]);
    for (const a of run.attacks) {
      expect(a.naive.attempts, a.id).toHaveLength(3);
      expect(a.herald.attempts, a.id).toHaveLength(3);
    }
  });
  it("every attempt is internally consistent: blocked is exactly 'completed and not admitted'", () => {
    for (const a of run.attacks)
      for (const x of [...a.naive.attempts, ...a.herald.attempts]) {
        if (x.error) expect([x.blocked, x.admitted]).toEqual([false, false]);
        else expect(x.blocked).toBe(!x.admitted);
        expect(x.admitted).toBe(x.status === 200 || (a.id === "owner-mismatch" && x.status === 200));
      }
  });
  it("Herald's attempts were answered by the live door: real statuses and plain reasons", () => {
    for (const a of run.attacks)
      for (const x of a.herald.attempts) {
        expect(x.error, `${a.id} #${x.n}`).toBeNull();
        expect([402, 403]).toContain(x.status);
        expect(x.reason, `${a.id} #${x.n}`).toBeTruthy();
      }
  });
  it("holds no secret, no IP address and no long encoded value", () => {
    const t = read("docs/attacks.json");
    expect(t).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
    expect(t).not.toMatch(/[A-Za-z0-9+/]{60,}/);
    expect(t).not.toMatch(/PRIVATE KEY|signKey|WALLET_EXPORT/);
  });
});

describe("the same numbers everywhere", () => {
  const t = totals(run);
  it("the README table is exactly the table computed from the file", () => {
    expect(read("README.md")).toContain(attackMarkdown(run));
    expect(read("README.md")).toContain(`**${outOf(t.herald)}**`);
    expect(read("README.md")).toContain(`**${outOf(t.naive)}**`);
  });
  it("/publish renders the same numbers, from the file", () => {
    const html = renderToStaticMarkup(createElement(AttackTable)).replace(/<!-- -->/g, "");
    for (const a of run.attacks) {
      expect(html).toContain(a.label);
      expect(html).toContain(outOf(score(a.naive)));
      expect(html).toContain(outOf(score(a.herald)));
    }
    expect(html).toContain(outOf(t.herald));
    expect(html).toContain(outOf(t.naive));
    expect(html).toContain("A pass is a ticket");
    expect(read("app/publish/page.tsx")).toContain("<AttackTable />");
  });
  it("a gate that let something in is shown as such, in the seal colour class", () => {
    const html = renderToStaticMarkup(createElement(AttackTable));
    expect(html.match(/atk-bad/g)?.length ?? 0).toBe(run.attacks.filter((a) => score(a.naive).blocked < score(a.naive).attempts).length + (t.naive.blocked < t.naive.attempts ? 1 : 0));
  });
  it("the counts say blocked, never got in", () => {
    const html = renderToStaticMarkup(createElement(AttackTable)).replace(/<!-- -->/g, "");
    expect(html).not.toContain("got in");
    expect(html).toContain(`${outOf(t.naive)}<span class="atk-note"> blocked</span>`);
    expect(html).toContain(`${outOf(t.herald)}<span class="atk-note"> blocked</span>`);
  });
});

describe("the README's live count and verify command", () => {
  it("the badge shows a number, or 'unknown', and never invents one", () => {
    expect(paidBadgeSvg(17)).toContain(">17<");
    expect(paidBadgeSvg(1234)).toContain(">1,234<");
    expect(paidBadgeSvg(null)).toContain(">unknown<");
    expect(paidBadgeSvg(17)).toContain("paid admissions on testnet");
  });
  it("the route serves it as an image, counted from the receipts store", async () => {
    const r = await paidSvg();
    expect(r.headers.get("content-type")).toContain("image/svg+xml");
    expect(await r.text()).toMatch(/>\d[\d,]*</);
  });
  it("/api/stats carries paidAdmissions, the number the hero shows", async () => {
    const j = (await (await stats()).json()) as { paidAdmissions: number | null };
    expect(typeof j.paidAdmissions).toBe("number");
    expect(j.paidAdmissions).toBeGreaterThanOrEqual(1);
  });
  it("the verify command picks the first real transaction out of the replay JSON, and asks the public proxy", () => {
    const readme = read("README.md");
    expect(readme).toContain("https://wallet-proxy.testnet.concordium.com/v0/submissionStatus/$tx");
    expect(readme).toContain("echo FAIL");
    expect(readme).toContain("PASS: $tx settled on testnet");
    const json = JSON.stringify({ last: { stranger: { txHash: null }, revoked: { txHash: null }, borrowed: { txHash: null }, badged: { txHash: "f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9" } } });
    const out = execFileSync("bash", ["-c", `printf '%s' "$J" | grep -o '"txHash":"[0-9a-f]\\{64\\}"' | head -1 | cut -d'"' -f4`], { env: { ...process.env, J: json }, encoding: "utf8" }).trim();
    expect(out).toBe("f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9");
  });
});
