import { receipts, type Receipt } from "@/lib/receipts";
import { VISITORS } from "@/lib/visitor";
import { DOOR_SCHEMA_VERSION } from "@/lib/receipts";
import { withJsonErrors } from "@/lib/jsonerrors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The last real run of each demo visitor (REPLAY on /door). One indexed lookup per visitor
 * (`where source = $1 order by at desc limit 1`), so a flood of other rows can't evict it.
 * Only runs on the current door (schema_version). The badged visitor falls back to a pinned paid admission on the
 * publisher API (7 CCD, pass reuse after).
 */
const PINNED_PAID_TX = "18367571feabc348cf3b0bbfa4f7e456be5402fe03de3fc26644820419eddb01";
const FIRST_PAID: Receipt = {
  id: "00000000-0000-4000-8000-000000000002",
  at: "2026-11-26T19:42:55.000Z",
  badge: "JyP9YVUwEXJHHMVD1FZNJ",
  verdict: "admitted",
  reasons: ["A paid admission on the publisher API (pinned replay): 7 CCD to the publisher for a pass, then a pass reuse with no new payment."],
  checks: [],
  txHash: PINNED_PAID_TX,
  explorerUrl: `https://ccdexplorer.io/testnet/transaction/${PINNED_PAID_TX}`,
  idpName: null,
  resource: "crawl:payer-binding",
  source: "demo:badged",
  schemaVersion: DOOR_SCHEMA_VERSION,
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
