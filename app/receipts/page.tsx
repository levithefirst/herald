import type { Metadata } from "next";
import { explorerBadge } from "@/lib/explorer";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { receipts, type Receipt } from "@/lib/receipts";
import { displayReasons } from "@/lib/reasons";

export const metadata: Metadata = { title: "Receipts", description: "Every decision Herald made at the door, with explorer links and no personal data." };
export const dynamic = "force-dynamic";

const PAGE = 25;

function Verdict({ r }: { r: Receipt }) {
  return <b className={r.verdict === "admitted" ? "rc-y" : "rc-n"}>{r.verdict.toUpperCase()}</b>;
}

/** In the list the badge itself links to CCDExplorer (each row is sent twice, so it stays short). */
function BadgeHref({ badge }: { badge: string }) {
  const url = explorerBadge(badge);
  return url ? (
    <a href={url} className="xlink">
      {badge} ↗
    </a>
  ) : (
    <>{badge}</>
  );
}

function Payment({ r }: { r: Receipt }) {
  if (r.txHash && r.explorerUrl)
    return (
      <a href={r.explorerUrl} className="rc-tx">
        {r.txHash.slice(0, 10)}… ↗
      </a>
    );
  if (r.explorerUrl)
    return (
      <a href={r.explorerUrl}>
        pass (bought here) ↗
      </a>
    );
  return <span className="text-text-muted">none</span>;
}

export default async function Receipts({ searchParams }: { searchParams: Promise<{ cursor?: string; newer?: string }> }) {
  const { cursor, newer: newerCursor } = await searchParams;
  const store = receipts();
  let rows: Receipt[] = [];
  let older: string | null = null;
  let newer: string | null = null;
  let failed = false;
  try {
    ({ rows, older, newer } = await store.pageSummary(PAGE, newerCursor ?? cursor ?? null, newerCursor ? "newer" : "older"));
  } catch {
    failed = true;
  }
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap pt-12 pb-24 lg:pt-20">
        <p className="t-label text-text-muted">The ledger</p>
        <h1 className="t-display mt-4">Receipts</h1>
        <p className="t-body mt-6 text-text-muted">
          Every time Herald lets an agent in or turns a badged one away, it writes a receipt. Requests with no badge at all are counted, not logged one by one. No IP addresses, no owner accounts, nothing about the person. Newest first, {PAGE} to a page.
        </p>
        {!store.persisted ? (
          <p className="mt-6 border border-text px-3 py-2 text-base">Not persisted: this deployment keeps receipts in memory, so they reset when the server restarts.</p>
        ) : null}
        {failed ? <p className="mt-6 text-seal">The receipts store is unreachable right now.</p> : null}
        {rows.length === 0 && !failed ? <p className="mt-10 text-text-muted">No receipts {cursor || newerCursor ? "on this page" : "yet. Knock on the door first"}.</p> : null}

        {rows.length ? (
          <>
            {/* One list for every width: cards on phones, a grid row from md up. */}
            <ol className="rc-list">
              {rows.map((r) => (
                <li key={r.id} className="rc-row">
                  <Link href={`/receipts/${r.id}`} className="rc-at" title="Details">
                    {r.at.replace("T", " ").slice(0, 19)}
                  </Link>
                  <Verdict r={r} />
                  <span className="rc-why">
                    {displayReasons(r).join(" ") || "All checks passed."}
                    <span className="rc-meta">
                      {r.badge ? <BadgeHref badge={r.badge} /> : "no badge"} · {r.resource}
                    </span>
                  </span>
                  <span className="rc-pay">
                    <Payment r={r} />
                  </span>
                </li>
              ))}
            </ol>
            <nav aria-label="Receipts pages" className="t-label mt-6 flex gap-6 [&_a]:inline-flex [&_a]:min-h-12 [&_a]:items-center">
              {cursor || newerCursor ? <Link href="/receipts">Newest</Link> : null}
              {newer ? <Link href={`/receipts?newer=${encodeURIComponent(newer)}`}>Newer</Link> : null}
              {older ? <Link href={`/receipts?cursor=${encodeURIComponent(older)}`}>Older</Link> : null}
            </nav>
          </>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
