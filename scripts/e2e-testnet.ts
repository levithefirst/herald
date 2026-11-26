/**
 * Live four-visitor run against a deployed Herald door. Needs the visitor keys and badges in env.
 *   CONCORDIUM_NETWORK=testnet pnpm e2e:testnet https://<herald>/api/crawl/payer-binding
 * Prints a 4-row table and writes docs/evidence/e2e-<date>.md (public data only).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { httpTransport, visit, VISITORS } from "../lib/visitor";
import { visitorSetupFromEnv } from "../lib/visitor-setup";

const EXPECT: Record<string, { status: number; step: number | null }> = {
  stranger: { status: 403, step: 1 },
  revoked: { status: 403, step: 3 },
  borrowed: { status: 403, step: 8 },
  badged: { status: 200, step: null },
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
      const failed = b.checks?.find((c) => c.status === "fail")?.step ?? null;
      const pass = r.final.status === EXPECT[v]!.status && failed === EXPECT[v]!.step;
      ok &&= pass;
      rows.push([v, String(r.final.status), (b.verdict ?? "").toUpperCase(), failed ? `step ${failed}` : "-", b.reasons?.join(" ") ?? "", b.receipt?.txHash ?? "-", pass ? "as expected" : "UNEXPECTED"]);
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
