/**
 * The LLM crawler from the command line, against a deployed Herald over HTTP.
 *   CONCORDIUM_NETWORK=testnet MISTRAL_API_KEY=... AGENT_LLM_WALLET_EXPORT=... AGENT_LLM_BADGE=... \
 *     pnpm agent:llm -- --base https://useherald.vercel.app [--budget 10]
 * Without MISTRAL_API_KEY it runs the SCRIPTED fallback (same real steps, labelled).
 */
import { runAgent } from "../lib/llmagent";
import { providersFromEnv } from "../lib/llmproviders";
import { agentBadge, agentWallet, httpTools } from "../lib/agentsetup";

async function main() {
  if (process.env.CONCORDIUM_NETWORK !== "testnet") {
    console.error("Refusing: set CONCORDIUM_NETWORK=testnet.");
    process.exit(2);
  }
  const a = process.argv.slice(2);
  const base = a[a.indexOf("--base") + 1] ?? process.env.HERALD_PUBLIC_URL;
  const budget = Number(a.includes("--budget") ? a[a.indexOf("--budget") + 1] : 10);
  const wallet = agentWallet();
  const badge = agentBadge();
  if (!base || a.indexOf("--base") < 0 && !process.env.HERALD_PUBLIC_URL) return void (console.error("usage: agent:llm -- --base <herald url> [--budget <ccd>]"), process.exit(2));
  if (!wallet || !badge) return void (console.error("Set AGENT_LLM_WALLET_EXPORT (or _B64) and AGENT_LLM_BADGE."), process.exit(2));
  const { providers, noProviderReason } = providersFromEnv();
  const run = await runAgent(httpTools(base, badge, wallet), {
    budgetCcd: budget,
    providers,
    noProviderReason,
    onEvent: (e) => {
      if (e.type === "starting") console.log(`Starting the agent… (${providers.map((p) => p.label).join(", ") || "no model configured"})`);
      if (e.type === "mode") console.log(e.mode === "live" ? `LIVE: ${e.provider}` : `SCRIPTED: ${e.reason}`);
      if (e.type === "error") console.log(`  error: ${e.message}`);
      if (e.type === "thought") console.log(`  thinks: ${e.text}`);
      if (e.type === "tool_call") console.log(`  → ${e.tool} ${JSON.stringify(e.input)}`);
      if (e.type === "tool_result") console.log(`  ← ${e.tool} ${JSON.stringify(e.output).slice(0, 220)}`);
    },
  });
  console.log(`\nProvider used: ${run.mode === "live" ? run.provider : "none (SCRIPTED)"}`);
  console.log(`Outcome: ${run.outcome}`);
  console.log(`\n${run.summary}`);
  // Only a link a tool returned for a real payment is ever printed.
  if (run.outcome === "paid" && run.payment?.explorer) console.log(`tx: ${run.payment.explorer}`);
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
