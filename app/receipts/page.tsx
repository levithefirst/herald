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
  return <span className={`font-serif font-semibold ${r.verdict === "admitted" ? "text-ok" : "text-no"}`}>{r.verdict.toUpperCase()}</span>;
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
      <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="font-mono text-xs">
        {r.txHash.slice(0, 10)}…
      </a>
    );
  if (r.explorerUrl)
    return (
      <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="text-xs">
        pass (bought here)
      </a>
    );
  return <span className="text-text-2">none</span>;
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
      <main id="main" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <p className="eyebrow mb-4"><b>●</b> The ledger</p>
        <h1 className="font-serif text-[clamp(2.5rem,6vw,4.25rem)] leading-[1.02] font-semibold tracking-[-0.02em]">Receipts</h1>
        <p className="mt-2 max-w-2xl text-text-2">
          Every time Herald lets an agent in or turns a badged one away, it writes a receipt. Requests with no badge at all are counted, not logged one by one. No IP addresses, no owner accounts, nothing about the person. Newest first, {PAGE} to a page.
        </p>
        {!store.persisted ? (
          <p className="mt-4 rounded-md border border-warn px-3 py-2 text-sm text-warn">Not persisted: this deployment keeps receipts in memory, so they reset when the server restarts.</p>
        ) : null}
        {failed ? <p className="mt-4 text-no">The receipts store is unreachable right now.</p> : null}
        {rows.length === 0 && !failed ? <p className="mt-8 text-text-2">No receipts {cursor || newerCursor ? "on this page" : "yet. Knock on the door first"}.</p> : null}

        {rows.length ? (
          <>
            {/* One list for every width: cards on phones, a grid row from md up. */}
            <ol className="rc-list">
              {rows.map((r) => (
                <li key={r.id} className="rc-row">
                  <Link href={`/receipts/${r.id}`} className="rc-at" title="Receipt details">
                    {r.at.replace("T", " ").slice(0, 19)}
                  </Link>
                  <span className="rc-v">
                    <Verdict r={r} />
                  </span>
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
            <nav aria-label="Receipts pages" className="mt-4 flex gap-4 text-sm">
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
