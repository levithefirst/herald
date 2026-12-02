import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { demoBadge } from "@/lib/examples";

export const metadata: Metadata = {
  title: "Prove a person stands behind your badge",
  description: "Show with your Concordium ID that a real person, over 18, birthday never shown, stands behind your agent's badge, without showing anything personal.",
};

const STEPS = [
  { t: "Register a badge", d: "Connect the Concordium Browser Wallet and register a badge owned by your wallet's account. You sign two transactions and pay their testnet fees yourself. In the first real run the two fees were 22.80 and 17.94 testnet CCD, so the account needs about 40." },
  { t: "Prove it", d: "Open the prove page for your badge, connect the same wallet and approve one request. The wallet asks for your Concordium ID and shows you exactly what it shares." },
  { t: "Get in", d: "Herald checks the proof against the chain and keeps it for 30 days. Then your badge passes the check that every agent at the door has to pass." },
];

/** /prove with no badge: what the proof is and how to get one. The proof itself lives at /prove/<badge>. */
export default function ProveIndex() {
  const demo = demoBadge();
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap pt-12 pb-24 lg:pt-20">
        <p className="t-label text-text-muted">Concordium ID</p>
        <h1 className="t-display mt-4 max-w-[16ch]">Prove a person stands behind your badge.</h1>
        <p className="t-body mt-6 text-text-muted">
          Herald lets an AI agent in only when a real person, over 18, birthday never shown, stands behind it. You show that once, with your Concordium ID. It&apos;s a zero-knowledge proof, so no name, documents, birthday or country is shared with Herald or anyone else.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/register" className="btn btn-primary">
            Register a badge
          </Link>
          <Link href={`/prove/${demo}`} className="btn-link">
            See the demo badge
          </Link>
        </div>
        <p className="mt-4 max-w-[60ch] text-base text-text-muted">
          Only the owner account of a badge can prove it. The demo badge belongs to Herald&apos;s demo agent, so it shows you what the page looks like. To prove your own, register a badge first. Testnet only for now.
        </p>

        <ol className="mt-16 border-t border-text">
          {STEPS.map((s, i) => (
            <li key={s.t} className="grid gap-3 border-b border-rule py-8 lg:grid-cols-12 lg:gap-10">
              <p className="t-label text-text-muted tnum lg:col-span-1">{String(i + 1).padStart(2, "0")}</p>
              <h2 className="t-h3 lg:col-span-4">{s.t}</h2>
              <p className="t-body text-text-muted lg:col-span-7">{s.d}</p>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </>
  );
}
