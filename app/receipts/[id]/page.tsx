import type { Metadata } from "next";
import { RevokedBanner } from "@/components/RevokedBanner";
import { ExplorerLink } from "@/components/Explorer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CheckList } from "@/components/CheckList";
import { receipts } from "@/lib/receipts";
import { displayReasons } from "@/lib/reasons";

export const metadata: Metadata = { title: "Receipt", description: "One decision at Herald's door, with every check." };
export const dynamic = "force-dynamic";

/** One receipt with every check (the list only carries the failing ones). */
export default async function ReceiptDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const r = await receipts().get(id).catch(() => null);
  if (!r) notFound();
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-2xl px-4 pt-10 pb-16 break-words">
        <p className="text-sm">
          <Link href="/receipts">← Receipts</Link>
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold">{r.verdict === "admitted" ? "Admitted" : "Refused"}</h1>
        <p className="mt-1 font-mono text-xs text-text-2">
          {r.at.replace("T", " ").slice(0, 19)} UTC · {r.badge ?? "no badge"} {r.badge ? <ExplorerLink value={r.badge} /> : null} · {r.resource} · {r.source}
        </p>
        <p className="mt-3">{displayReasons(r).join(" ") || "All checks passed."}</p>
        <RevokedBanner checks={r.checks} reasons={r.reasons} />
        {r.explorerUrl ? (
          <p className="mt-2 text-sm">
            <a href={r.explorerUrl} target="_blank" rel="noreferrer">
              {r.txHash ? `tx ${r.txHash.slice(0, 10)}… on CCDExplorer` : "Pass bought here (CCDExplorer)"}
            </a>
          </p>
        ) : null}
        {r.checks.length ? (
          <div className="mt-6">
            <CheckList checks={r.checks} steps={r.checks.map((c) => ({ step: c.step, label: c.label }))} />
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
