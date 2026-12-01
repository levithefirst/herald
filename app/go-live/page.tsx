import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Markdown } from "@/components/Markdown";
import { GO_LIVE_MD } from "@/lib/golive.generated";

export const metadata: Metadata = { title: "Going live", description: "The plan from testnet to mainnet, dated, with the price model, the abuse model and the grants path. Plans, not claims." };

/** Rendered from docs/GO-LIVE.md at build time, so the page and the doc say the same thing. */
export default function GoLive() {
  const repo = process.env.NEXT_PUBLIC_REPO_URL;
  return (
    <div className="min-h-dvh bg-bg text-text">
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-12 pb-16 sm:px-6 break-words">
        <Markdown source={GO_LIVE_MD} repoBlobBase={repo ? `${repo.replace(/\/$/, "")}/blob/HEAD` : null} />
        <p className="mt-10 text-sm text-text-2">
          This page is built from {repo ? <a href={`${repo.replace(/\/$/, "")}/blob/HEAD/docs/GO-LIVE.md`}>docs/GO-LIVE.md</a> : <code className="font-mono">docs/GO-LIVE.md</code>} in the repo.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
