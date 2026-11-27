import type { Metadata } from "next";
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

export default async function Receipts({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const { cursor } = await searchParams;
  const store = receipts();
  let rows: Receipt[] = [];
  let next: string | null = null;
  let failed = false;
  try {
    ({ rows, next } = await store.page(PAGE, cursor ?? null));
  } catch {
    failed = true;
  }
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-5xl px-4 pt-10">
        <h1 className="font-serif text-3xl font-semibold">Receipts</h1>
        <p className="mt-2 max-w-2xl text-text-2">
          Every time Herald lets an agent in or turns a badged one away, it writes a receipt. Requests with no badge at all are counted, not logged one by one. No IP addresses, no owner accounts, nothing about the person. Newest first.
        </p>
        {!store.persisted ? (
          <p className="mt-4 rounded-md border border-warn px-3 py-2 text-sm text-warn">Not persisted: this deployment keeps receipts in memory, so they reset when the server restarts.</p>
        ) : null}
        {failed ? <p className="mt-4 text-no">The receipts store is unreachable right now.</p> : null}
        {rows.length === 0 && !failed ? <p className="mt-8 text-text-2">No receipts {cursor ? "on this page" : "yet. Knock on the door first"}.</p> : null}

        {rows.length ? (
          <>
            {/* Phones: stacked cards, no sideways scroll. */}
            <ol className="mt-6 flex flex-col gap-3 md:hidden">
              {rows.map((r) => (
                <li key={r.id} className="rounded-lg border border-divider bg-surface p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <Verdict r={r} />
                    <span className="font-mono text-xs text-text-2">{r.at.replace("T", " ").slice(0, 16)} UTC</span>
                  </div>
                  <p className="mt-1 text-sm">{displayReasons(r).join(" ") || "All checks passed."}</p>
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-text-2">
                    <dt>Badge</dt>
                    <dd className="font-mono break-all text-text">{r.badge ?? "none"}</dd>
                    <dt>Resource</dt>
                    <dd className="break-all text-text">{r.resource}</dd>
                    <dt>Payment</dt>
                    <dd>
                      <Payment r={r} />
                    </dd>
                  </dl>
                </li>
              ))}
            </ol>

            <div className="mt-6 hidden overflow-x-auto rounded-lg border border-divider bg-surface md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-divider text-text-2">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">When (UTC)</th>
                    <th scope="col" className="px-3 py-2 font-medium">Verdict</th>
                    <th scope="col" className="px-3 py-2 font-medium">Badge</th>
                    <th scope="col" className="px-3 py-2 font-medium">Why</th>
                    <th scope="col" className="px-3 py-2 font-medium">Resource</th>
                    <th scope="col" className="px-3 py-2 font-medium">Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-divider align-top last:border-0">
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{r.at.replace("T", " ").slice(0, 19)}</td>
                      <td className="px-3 py-2">
                        <Verdict r={r} />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs break-all">{r.badge ?? "none"}</td>
                      <td className="px-3 py-2">{displayReasons(r).join(" ") || "All checks passed."}</td>
                      <td className="px-3 py-2 text-xs">{r.resource}</td>
                      <td className="px-3 py-2">
                        <Payment r={r} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Receipts pages" className="mt-4 flex gap-4 text-sm">
              {cursor ? <Link href="/receipts">Newest</Link> : null}
              {next ? <Link href={`/receipts?cursor=${encodeURIComponent(next)}`}>Older receipts</Link> : null}
            </nav>
          </>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
