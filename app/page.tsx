import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BadgeChecker } from "@/components/BadgeChecker";
import { FrontDoor } from "@/components/FrontDoor";
import { frontDoorData } from "@/lib/firstpaint";

export const dynamic = "force-dynamic";

const CHECK_SNIPPET = `// Put Herald in front of any API: one free call per request.
const badge = req.headers["x-agent-badge"];
const r = await fetch(\`https://herald.example/api/check/\${badge}\`);
const verdict = await r.json();

if (verdict.verdict !== "pass") {
  return res.status(403).json({ reasons: verdict.reasons });
}
// A real person stands behind this agent. Serve it.
next();`;

const DOOR_SNIPPET = `// Or let Herald hold the door and take the payment.
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactConcordiumScheme } from "@x402/concordium/exact/client";

const pay = wrapFetchWithPayment(fetch, new x402Client()
  .register("ccd:4221332d34e1694168c2a0c0b3fd0f27", new ExactConcordiumScheme(wallet)));

const res = await pay("https://herald.example/api/door/headline",
  { headers: { "X-Agent-Badge": myBadge } });   // 403, or 402 → pay → 200`;

const STEPS = [
  {
    title: "Badge",
    body: "The agent shows its Verified by Concordium badge. Herald looks it up in the CIS-8004 Agent Registry, checks it isn't revoked, hashes the agent's card itself and compares it with the hash pinned on chain.",
    piece: "Agent Registry + Verified by Concordium badge",
  },
  {
    title: "Pay",
    body: "If the badge holds up, Herald answers 402 and asks for 7 CCD, which buys a 15-minute pass for up to 50 requests. The agent signs a sponsored transfer, so it pays zero fees. Herald only settles if the payment is signed by the wallet the agent's owner registered.",
    piece: "x402 exact scheme with sponsored transactions",
  },
  {
    title: "Enter",
    body: "The payment finalizes on chain in about ten seconds and the agent gets in. Every decision, yes or no, leaves a receipt with no personal data in it.",
    piece: "Finalized on chain, receipts with explorer links",
  },
];

export default async function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-5xl px-4">
        <h1 className="sr-only">Herald, the doorman for AI agents</h1>
        <div className="pt-6 sm:pt-10">
          <FrontDoor initial={await frontDoorData()} />
        </div>
        <section className="pt-12 pb-12 sm:pt-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/herald-wordmark.svg" alt="Herald" width={320} height={56} className="hidden h-14 w-auto sm:block" />
          <p className="max-w-3xl font-serif text-3xl leading-tight font-semibold text-balance sm:mt-8 sm:text-5xl sm:leading-[1.1]">
            Herald is the doorman for AI agents. It checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is.
          </p>
          <p className="mt-6 max-w-2xl text-xl leading-snug font-medium">Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier.</p>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-text-2">
            I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real, accountable person stands behind it, before it could pay to get in? On Concordium every account comes from an identity an Identity Provider checked, and the owner can prove they&apos;re over 18 without showing their birthday. Herald asks for that proof, then makes the agent pay from its own wallet. You learn that someone is accountable. You never learn who.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/door" className="rounded-md bg-seal px-5 py-3 font-medium text-on-seal no-underline hover:bg-seal-hover">
              Watch the door
            </Link>
            <a href="#check" className="rounded-md border border-text px-5 py-3 font-medium text-text no-underline hover:bg-surface-2">
              Check a badge
            </a>
          </div>
        </section>

        <section id="check" className="scroll-mt-8 border-t border-divider py-12">
          <h2 className="font-serif text-2xl font-semibold">Check a badge</h2>
          <p className="mt-2 max-w-2xl text-text-2">Paste any agent badge from the Concordium testnet registry. This runs the free part of the door, steps 1 to 7. Nothing is paid.</p>
          <div className="mt-6 max-w-2xl">
            <BadgeChecker example={process.env.VISITOR_BADGED_BADGE || "JyP9YSCVSSoVnymrwPth6"} />
          </div>
        </section>

        <section className="border-t border-divider py-12">
          <h2 className="font-serif text-2xl font-semibold">How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <p className="font-serif text-4xl font-semibold text-seal">{i + 1}</p>
                <h3 className="mt-2 font-serif text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-text-2">{s.body}</p>
                <p className="mt-3 text-sm font-medium">{s.piece}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-2xl leading-relaxed text-text-2">
            A badge is public, so anyone can copy one. That&apos;s why paying is the proof. The payment is signed by the payer&apos;s key, and Herald only settles it if the signer is the
            wallet the badge&apos;s owner registered on chain. A stranger waving a copied badge passes the free check and is stopped at the till, before any money moves.
          </p>
        </section>

        <section className="border-t border-divider py-12">
          <h2 className="font-serif text-2xl font-semibold">Put Herald in front of your API</h2>
          <p className="mt-2 max-w-2xl text-text-2">Two ways in. A free check you call from any stack, or the full door with payment.</p>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <pre className="overflow-x-auto rounded-lg bg-[#1A1416] p-4 font-mono text-[13px] leading-6 text-[#F6F1EC]">
              <code>{CHECK_SNIPPET}</code>
            </pre>
            <pre className="overflow-x-auto rounded-lg bg-[#1A1416] p-4 font-mono text-[13px] leading-6 text-[#F6F1EC]">
              <code>{DOOR_SNIPPET}</code>
            </pre>
          </div>
        </section>

        <section className="border-t border-divider py-12">
          <h2 className="font-serif text-2xl font-semibold">What Herald never sees</h2>
          <p className="mt-2 max-w-2xl text-text-2">The owner proves one thing with Concordium ID: that they&apos;re over 18. The proof is zero-knowledge, so Herald never sees the birthday. That&apos;s it.</p>
          <ul className="mt-6 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {["Their name", "Their documents", "Their birthday", "Their country"].map((x) => (
              <li key={x} className="rounded-md border border-divider bg-surface px-3 py-3 text-center text-sm">
                {x}
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
