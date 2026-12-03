import { DISPATCH_LABEL } from "@/lib/publishers";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { articles } from "@/lib/articles";
import { publisherPayTo } from "@/lib/crawl";
import { priceMicroCcd } from "@/lib/x402";
import { receipts } from "@/lib/receipts";
import { readCounters, report } from "@/lib/counters";
import { doorMode, freeTierPerHour } from "@/lib/crawl";

export const metadata: Metadata = { title: "The Herald Dispatch", description: "My own dev log, run as a publisher so you can try Herald's door. It's not a customer." };
export const dynamic = "force-dynamic";

async function weekReport() {
  const since = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10);
  return report(await readCounters(since, "crawl").catch(() => []));
}

async function todayCounts() {
  try {
    const rows = await receipts().list(500);
    const today = new Date().toISOString().slice(0, 10);
    const mine = rows.filter((r) => r.at.startsWith(today) && r.resource.startsWith("crawl:"));
    return { admitted: mine.filter((r) => r.verdict === "admitted").length, refused: mine.filter((r) => r.verdict === "refused").length };
  } catch {
    return null;
  }
}

export default async function Crawl() {
  const list = articles();
  const price = Number(priceMicroCcd()) / 1e6;
  const counts = await todayCounts();
  const week = await weekReport();
  const mode = doorMode();
  const payTo = publisherPayTo();
  const base = (process.env.HERALD_PUBLIC_URL || "https://useherald.vercel.app").replace(/\/$/, "");
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-10">
        <h1 className="font-serif text-3xl font-semibold">The Herald Dispatch</h1>
        <p className="mt-2 text-lg text-text-2">{DISPATCH_LABEL}</p>
        <p className="mt-1 text-text-2">It charges AI crawlers per article, and Herald holds the door.</p>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-divider bg-surface p-3">
            <dt className="text-sm text-text-2">Price</dt>
            <dd className="font-serif text-xl font-semibold">{price} testnet CCD</dd>
          </div>
          <div className="rounded-md border border-divider bg-surface p-3">
            <dt className="text-sm text-text-2">Admitted today</dt>
            <dd className="font-serif text-xl font-semibold text-ok">{counts ? counts.admitted : "n/a"}</dd>
          </div>
          <div className="rounded-md border border-divider bg-surface p-3">
            <dt className="text-sm text-text-2">Refused today</dt>
            <dd className="font-serif text-xl font-semibold text-no">{counts ? counts.refused : "n/a"}</dd>
          </div>
        </dl>
        {payTo ? (
          <p className="mt-3 text-sm text-text-2">
            Payments go to the publisher&apos;s own account, <a href={`https://ccdexplorer.io/testnet/account/${payTo}`}>{payTo.slice(0, 8)}…</a>, not to Herald.
          </p>
        ) : null}

        <section aria-labelledby="report-h" className="mt-8 rounded-lg border border-divider bg-surface p-4">
          <h2 id="report-h" className="font-serif text-xl font-semibold">
            This week at the door <span className="text-sm font-normal text-text-2">(mode: {mode})</span>
          </h2>
          <p className="mt-2">
            {week.total ? `${week.pctValidOfAll}% of agent traffic this week carried a valid badge (${week.validBadge} of ${week.total} requests).` : "No traffic recorded this week yet."}
          </p>
          <p className="mt-1 text-sm text-text-2">
            Free tier: {freeTierPerHour()} teasers per IP address per hour (not per badge or owner), then a 429. Lanes: {Object.entries(week.byLane).map(([k, v]) => `${k} ${v}`).join(", ") || "none yet"}. Raw numbers: <Link href="/api/crawl/report">/api/crawl/report</Link>.
          </p>
        </section>

        <h2 className="mt-10 font-serif text-2xl font-semibold">Articles</h2>
        <ul className="mt-4 flex flex-col gap-4">
          {list.map((a) => (
            <li key={a.slug} className="rounded-lg border border-divider bg-surface p-4">
              <p className="font-serif text-lg font-semibold">{a.title}</p>
              <p className="mt-1 text-text-2">{a.summary}</p>
              <p className="mt-2 font-mono text-xs text-text-2">
                /api/crawl/{a.slug} · {a.wordCount} words
              </p>
            </li>
          ))}
        </ul>

        <h2 className="mt-10 font-serif text-2xl font-semibold">Try it</h2>
        <p className="mt-2 text-text-2">An anonymous scraper gets the free tier: a teaser, then a polite 429. A badged crawler pays and gets the whole article.</p>
        <pre className="mt-4 overflow-x-auto rounded-lg border border-divider bg-surface p-4 font-mono text-[13px] leading-6 text-text">
          <code>{`# Anonymous scraper
curl ${base}/api/crawl/payer-binding

# Badged crawler (asks to pay: 402 with the x402 terms)
curl -H "X-Agent-Badge: <your badge>" ${base}/api/crawl/payer-binding

# Pay and read it, from the repo
CONCORDIUM_NETWORK=testnet pnpm tsx agents/visitor.ts --as badged \\
  --url ${base}/api/crawl/payer-binding`}</code>
        </pre>
        <p className="mt-4">
          <Link href="/door">Watch four crawlers knock on this article live</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
