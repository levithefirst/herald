import type { Metadata } from "next";
import { ExplorerLink } from "@/components/Explorer";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ProveClient } from "./ProveClient";

export const metadata: Metadata = { title: "Prove a person stands behind a badge", description: "Prove with Concordium ID that a real, accountable person stands behind a badge, without showing anything personal." };

export default async function Prove({ params }: { params: Promise<{ badge: string }> }) {
  const { badge } = await params;
  const b = decodeURIComponent(badge);
  return (
    <div className="min-h-dvh bg-bg text-text">
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-12 pb-16 sm:px-6">
        <p className="eyebrow mb-4"><b>●</b> Concordium ID</p>
        <h1 className="font-serif text-[clamp(2.5rem,6vw,4.25rem)] leading-[1.02] font-semibold tracking-[-0.02em]">Prove it</h1>
        <p className="mt-2 text-text-2">
          You prove, with your Concordium ID, that a real, accountable person stands behind this badge. It&apos;s a zero-knowledge proof: nothing personal is shown to Herald or anyone else.
        </p>
        <p className="mt-1 text-text-2">The proof is good for 30 days, and Herald re-checks it against the chain on every paid visit.</p>
        <p className="mt-4 break-all font-mono text-sm">
          Badge: {b} <ExplorerLink value={b} />
        </p>
        <ProveClient badge={b} />
      </main>
      <SiteFooter />
    </div>
  );
}
