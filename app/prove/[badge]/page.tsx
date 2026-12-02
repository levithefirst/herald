import type { Metadata } from "next";
import Link from "next/link";
import { ExplorerLink } from "@/components/Explorer";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ProveClient } from "./ProveClient";

export const metadata: Metadata = { title: "Prove a person stands behind a badge", description: "Prove with Concordium ID that a real person, over 18, birthday never shown, stands behind a badge, without showing anything personal." };

export default async function Prove({ params }: { params: Promise<{ badge: string }> }) {
  const { badge } = await params;
  const b = decodeURIComponent(badge);
  return (
    <div className="min-h-dvh bg-bg text-text">
      <SiteHeader />
      <main id="main" className="wrap pt-12 pb-24 lg:pt-20">
        <p className="t-label text-text-muted">Concordium ID</p>
        <h1 className="t-display mt-4">Prove it</h1>
        <p className="t-body mt-6 text-text-muted">
          You prove, with your Concordium ID, that a real person, over 18, birthday never shown, stands behind this badge. It&apos;s a zero-knowledge proof: nothing personal is shown to Herald or anyone else.
        </p>
        <p className="mt-3 max-w-[60ch] text-base text-text-muted">The proof is good for 30 days, and Herald re-checks it against the chain on every paid visit. Only the badge&apos;s owner account can prove it.</p>
        <p className="t-mono mt-6 break-all">
          Badge: {b} <ExplorerLink value={b} />
        </p>
        <ProveClient badge={b} />
        <p className="mt-10 text-base text-text-muted">
          Not your badge? <Link href="/register">Register one for your own account</Link>, or read <Link href="/prove">how the proof works</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
