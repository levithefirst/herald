import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExplorerLink } from "@/components/Explorer";

const read = (f: string) => readFileSync(f, "utf8");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|md)$/.test(f) ? [p] : [];
  });
}
const isComment = (l: string) => /^\s*(\*|\/\/|\/\*)/.test(l);

describe("the free check says what it does and doesn't show", () => {
  const page = read("app/page.tsx");
  it("the homepage snippet no longer says 'serve it' on pass", () => {
    expect(page).not.toMatch(/Serve it/i);
    expect(page).toContain("does not show the caller owns it");
    expect(page).toContain("Only the paid door proves ownership");
  });
  it("the page explains it in words too", () => {
    expect(page).toContain("does not show the caller owns the badge");
    expect(page).toContain("Only the paid door proves ownership");
  });
  it("the README says the same", () => {
    expect(read("README.md")).toContain("They do not show that the caller owns the badge");
  });
});

describe("publishers are told the truth about remoteCheckEngine", () => {
  const publish = read("app/publish/page.tsx");
  const pkg = read("packages/door/README.md");
  it("/publish and the package README say it is log-only and where the paid lane runs", () => {
    for (const t of [publish, pkg]) {
      expect(t).toContain("log-only");
      expect(t).toContain("never takes a payment");
      expect(t).toContain("/api/p/");
    }
  });
  it("'send me' is replaced by a DM to @levithefirst on X", () => {
    expect(publish).toContain("DM <a href=\"https://x.com/levithefirst\">@levithefirst on X</a>");
    expect(pkg).toContain("[@levithefirst on X](https://x.com/levithefirst)");
    for (const f of [...files("app"), ...files("components"), "README.md", "packages/door/README.md"]) expect(read(f), f).not.toMatch(/send me\b/i);
  });
});

describe("GO-LIVE money and to-do lines", () => {
  const g = read("docs/GO-LIVE.md");
  const sec3 = g.slice(g.indexOf("## 3. Sponsor account and fees"), g.indexOf("## 4."));
  it("section 3: the publisher gets the full price, Herald pays the fee and earns nothing", () => {
    expect(sec3).toContain("the publisher gets the full price, Herald pays the network fee, and Herald earns nothing");
    expect(sec3).toMatch(/\| The publisher receives \| 7\.00, the full price \|/);
    expect(sec3).toMatch(/\| Herald earns \| 0 \|/);
    expect(sec3).not.toMatch(/margin/i);
    expect(sec3).not.toMatch(/Herald's own revenue/i);
  });
  it("a planned mainnet fee is a plan, not revenue", () => {
    expect(sec3).toContain("A planned mainnet fee (a plan, not revenue)");
    expect(sec3).toContain("I haven't set its size and nothing like it exists today");
  });
  it("/go-live has no 'waiting on', no 'Before judging', no hackathon talk", () => {
    expect(g).not.toMatch(/waiting on/i);
    expect(g).not.toMatch(/before judging/i);
    expect(g).not.toMatch(/hackathon|judge|judging/i);
    expect(read("lib/golive.generated.ts")).toBe(read("lib/golive.generated.ts").replace(/waiting on/gi, "waiting on")); // generated copy is current:
    expect(read("lib/golive.generated.ts")).toContain(JSON.stringify(g).slice(1, -1).slice(0, 200));
    expect(read("lib/golive.generated.ts")).not.toMatch(/waiting on|Before judging/);
  });
  it("mainnet explorer links say mainnet, testnet ones say testnet", () => {
    const main = renderToStaticMarkup(createElement(ExplorerLink, { value: "<10082,0>" }));
    expect(main).toContain("ccdexplorer.io/mainnet/instance/10082/0");
    expect(main).toContain("(mainnet)");
    expect(main).not.toContain("(testnet)");
    const test = renderToStaticMarkup(createElement(ExplorerLink, { value: "<12802,0>" }));
    expect(test).toContain("ccdexplorer.io/testnet/instance/12802/0");
    expect(test).toContain("(testnet)");
  });
});

describe("a pass is a ticket, said plainly", () => {
  it("on the site and in the README", () => {
    for (const f of ["app/page.tsx", "app/door/page.tsx", "README.md"]) {
      const t = read(f);
      expect(t, f).toContain("works like a ticket");
      expect(t, f).toMatch(/15 minutes or 50 requests/);
      expect(t, f).toMatch(/registered wallet/);
    }
  });
});

describe("README: Check it in 2 minutes", () => {
  const r = read("README.md");
  const sec = r.slice(r.indexOf("## Check it in 2 minutes"), r.indexOf("## See it"));
  it("is a claim / link / expected result table that includes /register and /prove", () => {
    expect(sec).toContain("| Claim | Link | Expected result |");
    expect(sec).toContain("/register");
    expect(sec).toContain("/prove");
    expect(sec.split("\n").filter((l) => l.startsWith("| ") && !l.includes("---")).length).toBeGreaterThanOrEqual(10);
  });
  it("keeps the VIDEO_URL markers", () => {
    expect(r).toContain("<!-- VIDEO_URL -->");
    expect(r).toContain("<!-- /VIDEO_URL -->");
  });
  it("says 'Testnet only for now'", () => {
    expect(r).toContain("Testnet only for now");
  });
});

describe("the repo holds the neutral trail, not the private prompts", () => {
  it("JUDGING.md is just the logged-out trail", () => {
    const j = read("docs/JUDGING.md");
    expect(j.startsWith("# Logged-out trail")).toBe(true);
    expect(j).not.toMatch(/first place|strategy|round \d|\bscores?\b|winner|competit/i);
    expect(j.length).toBeLessThan(6000);
  });
  it("the private prompts are out of docs/", () => {
    for (const f of ["MASTER_PROMPT", "FIX_PROMPT", "FIX_PROMPT_R2", "FIX_PROMPT_R2_FOLLOWUP", "FIX_PROMPT_R3", "OUTREACH-DRAFT", "X-POST"]) expect(existsSync(`docs/${f}.md`), f).toBe(false);
  });
  it("every relative link in README and the public docs points at a file that exists", () => {
    const bad: string[] = [];
    for (const f of ["README.md", "docs/SUBMISSION.md", "docs/ENCODE-COPY.md", "docs/REGISTER.md", "docs/GO-LIVE.md", "docs/DEMO-SCRIPT.md", "docs/JUDGING.md"]) {
      for (const m of read(f).matchAll(/\]\(((?!https?:|#|\/|mailto:)[^)\s#]+)(#[^)]*)?\)/g)) {
        const href = decodeURIComponent(m[1]!);
        // Relative to the file, or to the repo root (GO-LIVE.md is rendered on /go-live against the repo root).
        if (!existsSync(path.join(path.dirname(f), href)) && !existsSync(href)) bad.push(`${f} -> ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("no hackathon or judge talk on pages a visitor reads", () => {
  it("app, components, articles and the go-live plan", () => {
    const hits: string[] = [];
    for (const f of [...files("app"), ...files("components"), ...files("content"), "lib/golive.generated.ts"]) {
      read(f).split("\n").forEach((l, i) => {
        if (isComment(l)) return;
        if (/hackathon|\bjudg(e|es|ing)\b/i.test(l)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});

describe("README top, and 'Not audited' beside the mainnet plan", () => {
  const r = read("README.md");
  const at = (t: string) => {
    const i = r.indexOf(t);
    expect(i, t).toBeGreaterThan(-1);
    return i;
  };
  it("the first ten content lines are: title, one-line pitch, VIDEO_URL, verify command, live count, honesty table", () => {
    const content = r.split("\n").filter((l) => l.trim());
    const top = content.slice(0, 10);
    expect(top[0]).toBe("# Herald");
    expect(top[1]).toContain("**Herald is the doorman for AI agents:");
    expect(top[1]).toContain("a real person, over 18, birthday never shown");
    expect(top[1]).toContain("Testnet only for now.");
    expect(top[2]).toContain("<!-- VIDEO_URL -->");
    expect(top[2]).toContain("<!-- /VIDEO_URL -->");
    expect(top[3]).toContain("Verify in 30 seconds, no wallet");
    expect(top[4]).toContain("/api/paid-admissions.svg");
    expect(top[4]).toContain("counted live");
    expect(top.slice(5).every((l) => l.startsWith("|"))).toBe(true);
    const status = top.slice(7).map((l) => l.split("|")[1]!.trim());
    expect(status).toEqual(["**Real**", "**Testnet only**", "**Not built yet**"]);
  });
  it("then the logo, Run live test, and the no-wallet table, before the pitch", () => {
    const logo = at('<p align="center"><img src="public/brand/herald-lockup.svg"');
    const run = at("Press **Run live test**");
    const table = at("## Check it in 2 minutes");
    const pitch = at("Stop guessing which AI crawlers to block");
    expect(at("| **Not built yet** |")).toBeLessThan(logo);
    expect(logo).toBeLessThan(run);
    expect(run).toBeLessThan(table);
    expect(table).toBeLessThan(pitch);
  });
  it("the first table needs no wallet; the wallet rows are in their own table after it", () => {
    const tables = r.slice(at("## Check it in 2 minutes"), at("## See it"));
    const [noWallet, withWallet] = tables.split("**With the Concordium Browser Wallet**");
    expect(noWallet).toContain("| Claim | Link | Expected result |");
    expect(noWallet).not.toContain("/register](");
    expect(noWallet).toContain("/prove");
    expect(withWallet).toContain("/register");
    expect(withWallet).toContain("/prove/JyP9YVUwEXJHHMVD1FZNJ");
  });
  it("README and /go-live say 'Not audited' next to the mainnet plan", () => {
    expect(r).toMatch(/Testnet only for now\. \*\*Not audited:\*\*/);
    expect(r).toContain("then mainnet (a plan, not audited)");
    const g = read("docs/GO-LIVE.md");
    expect((g.match(/not audited/gi) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(g).toContain("**Not audited.**");
    expect(g).toContain("One paid admission on mainnet at a tiny price (not audited)");
    expect(read("lib/golive.generated.ts")).toContain("Not audited.");
  });
});

describe("fees are stated as measured, not as 'small'", () => {
  it("the register and prove pages give the first real run's fees", () => {
    for (const f of ["app/register/page.tsx", "app/prove/page.tsx", "docs/REGISTER.md"]) {
      const t = read(f);
      expect(t, f).not.toMatch(/small testnet fee/i);
      expect(t, f).toContain("22.80 and 17.94");
    }
    expect(read("docs/GO-LIVE.md")).not.toMatch(/small fee/i);
  });
});

describe("step 6 (linked key) matches the real hero receipt", () => {
  it("the receipt's step 6 passes with no linked key, and the rail says exactly that", async () => {
    const { PINNED_PAID_RUN } = await import("@/lib/pinnedpaid");
    const { evidenceLine } = await import("@/lib/railevidence");
    const c = PINNED_PAID_RUN.checks.find((x) => x.id === "linked")!;
    expect(c.status).toBe("pass");
    expect((c.evidence as Record<string, unknown>).linked).toBe(false);
    expect(evidenceLine("linked", c)).toBe("no linked key (optional)");
  });
  it("the homepage walkthrough shows step 6 the way the receipt does, and the docs call it optional", () => {
    expect(read("app/page.tsx")).toContain("linked key none (optional)      pass");
    for (const f of ["README.md", "docs/SUBMISSION.md", "docs/ENCODE-COPY.md"]) expect(read(f), f).toMatch(/no linked key \(optional\)/);
    expect(read("README.md")).toContain("Linked key (optional, passes when there is none)");
  });
});
