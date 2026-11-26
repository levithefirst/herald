/**
 * CLI visitor agent. Knocks on a Herald door over HTTP, pays with x402 when asked.
 *   CONCORDIUM_NETWORK=testnet pnpm tsx agents/visitor.ts --as badged --url https://<herald>/api/crawl/payer-binding
 * Keys: VISITOR_<ROLE>_WALLET_EXPORT(_B64). Badges: VISITOR_BADGED_BADGE, VISITOR_REVOKED_BADGE. Prints public data only.
 */
import { httpTransport, visit, VISITORS, type VisitorKind } from "../lib/visitor";
import { visitorSetupFromEnv } from "../lib/visitor-setup";

async function main() {
  if (process.env.CONCORDIUM_NETWORK !== "testnet") {
    console.error("Refusing: set CONCORDIUM_NETWORK=testnet.");
    process.exit(2);
  }
  const a = process.argv.slice(2);
  const as = a[a.indexOf("--as") + 1] as VisitorKind;
  const url = a[a.indexOf("--url") + 1];
  if (!VISITORS.includes(as) || !url || a.indexOf("--url") < 0) {
    console.error(`usage: agents/visitor.ts --as <${VISITORS.join("|")}> --url <door url>`);
    process.exit(2);
  }
  const r = await visit(as, httpTransport(url), visitorSetupFromEnv(), (e) => {
    if (e.type === "knock") console.log(e.withPayment ? "→ knocking again with payment" : "→ knocking");
    if (e.type === "payment_required") console.log(`← 402: pay ${Number(e.amount) / 1e6} ${e.asset}`);
    if (e.type === "paying") console.log(`  signing a sponsored payment from ${e.from}`);
  });
  const b = r.final.body as { verdict?: string; reasons?: string[]; receipt?: { txHash?: string; explorer?: { ccdexplorer?: string } } };
  console.log(`← ${r.final.status} ${String(b.verdict ?? "").toUpperCase()}${b.reasons?.length ? `: ${b.reasons.join(" ")}` : ""}`);
  if (b.receipt?.txHash) console.log(`  tx ${b.receipt.txHash}\n  ${b.receipt.explorer?.ccdexplorer}`);
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
