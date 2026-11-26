/**
 * Live four-visitor run against a deployed Herald door. Needs the visitor keys and badges in env.
 *   CONCORDIUM_NETWORK=testnet pnpm e2e:testnet https://<herald>/api/crawl/payer-binding
 * Prints a 4-row table and writes docs/evidence/e2e-<date>.md (public data only).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { httpTransport, visit, VISITORS } from "../lib/visitor";
import { visitorSetupFromEnv } from "../lib/visitor-setup";

// By check id, not step number, so renumbering steps never breaks the evidence run.
const EXPECT: Record<string, { status: number[]; failedId: string | null; lane?: string[] }> = {
  stranger: { status: [200, 429], failedId: null, lane: ["free", "throttled"] }, // free tier teaser, never the full article
  revoked: { status: [403], failedId: "active" },
  borrowed: { status: [403], failedId: "payer" },
  badged: { status: [200], failedId: null, lane: ["fast"] },
};

async function main() {
  if (process.env.CONCORDIUM_NETWORK !== "testnet") {
    console.error("Refusing: set CONCORDIUM_NETWORK=testnet.");
    process.exit(2);
  }
  const url = process.argv[2] ?? (process.env.HERALD_PUBLIC_URL ? `${process.env.HERALD_PUBLIC_URL.replace(/\/$/, "")}/api/crawl/payer-binding` : "");
  if (!url) {
    console.error("usage: e2e-testnet.ts <door url>");
    process.exit(2);
  }
  const setup = visitorSetupFromEnv();
  const rows: string[][] = [];
  let ok = true;
  for (const v of VISITORS) {
    try {
      const r = await visit(v, httpTransport(url), setup);
      const b = r.final.body as { verdict?: string; reasons?: string[]; checks?: { step: number; status: string }[]; receipt?: { txHash?: string } };
      const failedCheck = b.checks?.find((c) => c.status === "fail") as { step: number; id?: string } | undefined;
      const failed = failedCheck?.step ?? null;
      const lane = r.final.headers["x-herald-lane"] ?? "";
      const e = EXPECT[v]!;
      const fullText = typeof (b as { data?: { text?: string } }).data?.text === "string";
      const pass = e.status.includes(r.final.status) && (failedCheck?.id ?? null) === e.failedId && (!e.lane || e.lane.includes(lane)) && (v === "badged" ? fullText : !fullText);
      ok &&= pass;
      rows.push([v, String(r.final.status), (b.verdict ?? lane).toUpperCase(), failed ? `step ${failed}` : "-", b.reasons?.join(" ") ?? "", b.receipt?.txHash ?? "-", pass ? "as expected" : "UNEXPECTED"]);
      if (v === "badged" && r.reuse) {
        const rb = r.reuse.body as { verdict?: string; via?: string; receipt?: { txHash?: string | null } };
        const ok2 = r.reuse.status === 200 && rb.via === "pass" && !rb.receipt?.txHash;
        ok &&= ok2;
        rows.push(["badged (pass reuse)", String(r.reuse.status), (rb.verdict ?? "").toUpperCase(), "-", "Pass reused, no new payment.", "- (no new tx)", ok2 ? "as expected" : "UNEXPECTED"]);
      }
    } catch (e) {
      ok = false;
      rows.push([v, "error", "", "", e instanceof Error ? e.message : String(e), "-", "UNEXPECTED"]);
    }
  }
  const head = ["Visitor", "HTTP", "Verdict", "Refused at", "Reason", "Tx hash", "Result"];
  const md = [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
  console.log(md);
  const date = new Date().toISOString().slice(0, 10);
  mkdirSync("docs/evidence", { recursive: true });
  const tx = rows.find((r) => r[0] === "badged")?.[5];
  writeFileSync(
    `docs/evidence/e2e-${date}.md`,
    `# Live e2e run, ${new Date().toISOString()}\n\nDoor: ${url}\nNetwork: Concordium testnet\n\n${md}\n\n${tx && tx !== "-" ? `Paid admission on CCDExplorer: https://ccdexplorer.io/testnet/transaction/${tx}\n` : ""}`,
  );
  console.log(`\nwritten docs/evidence/e2e-${date}.md`);
  process.exit(ok ? 0 : 1);
}
main();
