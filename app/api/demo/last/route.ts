import { receipts, type Receipt } from "@/lib/receipts";
import { VISITORS } from "@/lib/visitor";
import { MEASURED_FEE_TX } from "@/lib/pricing";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The last real run of each demo visitor (REPLAY on /door). One indexed lookup per visitor
 * (`where source = $1 order by at desc limit 1`), so a flood of other rows can't evict it.
 * The badged visitor falls back to the first paid admission, pinned.
 */
const FIRST_PAID: Receipt = {
  id: "00000000-0000-4000-8000-000000000001",
  at: "2026-11-26T15:20:00.000Z",
  badge: "JyP9YVUwEXJHHMVD1FZNJ",
  verdict: "admitted",
  reasons: ["The first paid admission on testnet (pinned replay)."],
  checks: [],
  txHash: MEASURED_FEE_TX,
  explorerUrl: `https://ccdexplorer.io/testnet/transaction/${MEASURED_FEE_TX}`,
  idpName: null,
  resource: "headline",
  source: "demo:badged",
};

const KNOWN = [...VISITORS, "llm"] as const;

async function last(v: string): Promise<Receipt | null> {
  try {
    if (v === "llm") {
      const rows = await Promise.all(["demo:llm-live", "demo:llm-scripted"].map((src) => receipts().lastBySource(src)));
      return rows.filter((x): x is Receipt => !!x).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
    }
    return (await receipts().lastBySource(`demo:${v}`)) ?? (v === "badged" ? FIRST_PAID : null);
  } catch {
    return v === "badged" ? FIRST_PAID : null;
  }
}

async function handleGET(req: Request) {
  const one = new URL(req.url).searchParams.get("visitor");
  if (one) {
    if (!(KNOWN as readonly string[]).includes(one)) return Response.json({ error: "bad_request", message: `visitor must be one of ${KNOWN.join(", ")}` }, { status: 400 });
    return Response.json({ visitor: one, last: await last(one) }, { headers: { "cache-control": "no-store" } });
  }
  const entries = await Promise.all(KNOWN.map(async (v) => [v, await last(v)] as const));
  return Response.json({ last: Object.fromEntries(entries) }, { headers: { "cache-control": "no-store" } });
}

export const GET = withJsonErrors(handleGET, "/api/demo/last");
