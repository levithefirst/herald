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

const NEVER = ["Their name", "Their documents", "Their birthday", "Their country"];
const STRIP = ["Badge checked on chain", "Paid in CCD", "Zero gas for the agent", "A receipt for every yes and no", "No name", "No birthday", "No country"];

export default async function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        {/* Hero: the pitch, big, next to a door left ajar. */}
        <section className="grain relative overflow-hidden border-b border-divider">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-10 pb-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-16 lg:gap-y-10 lg:pt-20 lg:pb-20">
            <div className="contents">
              <p className="eyebrow lg:col-span-2">
                <b>●</b> Live on Concordium testnet · Trusted Agents Hackathon
              </p>
              <h1 className="relative z-10 -mt-4 font-serif lg:col-span-2 lg:-mt-6 text-[clamp(3.1rem,10.5vw,8.75rem)] leading-[0.86] tracking-[-0.04em] uppercase">
                The doorman <span className="text-seal">for AI&nbsp;agents.</span>
              </h1>
            </div>
            <div className="lg:col-start-1 lg:row-start-3">
              <p className="mt-2 max-w-xl text-lg leading-relaxed text-text sm:text-xl">
                Herald checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/door" className="btn-press inline-flex items-center gap-2 rounded-full bg-seal px-6 py-3.5 font-medium text-on-seal no-underline hover:bg-seal-hover">
                  Watch the door <span className="arrow" aria-hidden="true">→</span>
                </Link>
                <a href="#check" className="btn-press inline-flex items-center gap-2 rounded-full border border-border px-6 py-3.5 font-medium text-text no-underline hover:bg-surface-2">
                  Check a badge
                </a>
              </div>
            </div>
            <div className="flex justify-center lg:col-start-2 lg:row-start-3 lg:-mt-44 lg:justify-end" aria-hidden="true">
              <div className="door">
                <div className="door-frame">
                  <div className="door-light" />
                  <div className="door-leaf">
                    <span className="door-peep" />
                    <span className="door-knob" />
                  </div>
                </div>
                <p className="door-tag eyebrow">
                  <b>●</b> badge, then pay
                </p>
              </div>
            </div>
          </div>
          <div className="overflow-hidden border-t border-divider py-3" aria-hidden="true">
            <div className="marquee font-mono text-xs tracking-[0.14em] text-text-2 uppercase">
              {[0, 1].map((k) => (
                <div key={k} className="flex">
                  {STRIP.map((x) => (
                    <span key={x + k} className="px-6">
                      <span className="mr-6 text-seal">✕</span>
                      {x}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why: the problem in my own words. */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid gap-8 lg:grid-cols-[14rem_1fr]">
            <p className="eyebrow">
              <b>01</b> Why I built it
            </p>
            <div>
              <p className="max-w-4xl font-serif text-[clamp(1.9rem,4.4vw,3.6rem)] leading-[1.02] tracking-tight">
                Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier.
              </p>
              <p className="mt-8 max-w-2xl text-lg leading-relaxed text-text-2">
                I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real, accountable person stands behind it, before it could pay to get in? On Concordium every account comes from an identity an Identity Provider checked, and the owner can prove they&apos;re over 18 without showing their birthday. Herald asks for that proof, then makes the agent pay from its own wallet. You learn that someone is accountable. You never learn who.
              </p>
            </div>
          </div>
        </section>

        {/* The live door, real runs. */}
        <section className="border-y border-divider bg-surface/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
            <p className="eyebrow mb-6">
              <b>02</b> Tonight at the door
            </p>
            <FrontDoor initial={await frontDoorData()} />
          </div>
        </section>

        {/* How it works: a ledger, three rows. */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <p className="eyebrow">
            <b>03</b> How it works
          </p>
          <h2 className="mt-4 font-serif text-[clamp(2.2rem,6vw,4.5rem)] leading-[0.9] uppercase">Badge. Pay. Enter.</h2>
          <ol className="mt-12 border-t border-divider">
            {STEPS.map((s, i) => (
              <li key={s.title} className="group grid gap-4 border-b border-divider py-8 md:grid-cols-[8rem_14rem_1fr] md:gap-8 md:py-10">
                <p className="font-serif text-6xl leading-none text-seal md:text-7xl">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="font-serif text-3xl uppercase">{s.title}</h3>
                <div>
                  <p className="max-w-2xl text-lg leading-relaxed text-text-2">{s.body}</p>
                  <p className="mt-4 font-mono text-xs tracking-[0.1em] text-text uppercase">{s.piece}</p>
                </div>
              </li>
            ))}
          </ol>
          <figure className="mt-16 grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-start">
            <blockquote className="font-serif text-[clamp(2rem,4.5vw,3.5rem)] leading-[0.95] uppercase">
              A badge is public. <span className="text-seal">Paying is the proof.</span>
            </blockquote>
            <p className="max-w-2xl text-lg leading-relaxed text-text-2">
              Anyone can copy a badge. The payment is signed by the payer&apos;s key, and Herald only settles it if the signer is the wallet the badge&apos;s owner registered on chain. A stranger waving a copied badge passes the free check and is stopped at the till, before any money moves.
            </p>
          </figure>
        </section>

        {/* Try it: the free check. */}
        <section id="check" className="scroll-mt-20 border-y border-divider bg-seal text-on-seal">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
            <div>
              <p className="font-mono text-xs tracking-[0.14em] uppercase">04 Try it</p>
              <h2 className="mt-4 font-serif text-[clamp(2.2rem,6vw,4.5rem)] leading-[0.9] uppercase">Check a badge</h2>
              <p className="mt-4 max-w-md text-lg">Paste any agent badge from the Concordium testnet registry. This runs the free part of the door, steps 1 to 7. Nothing is paid.</p>
            </div>
            <div className="dark rounded-2xl bg-bg p-4 text-text sm:p-6">
              <BadgeChecker example={process.env.VISITOR_BADGED_BADGE || "JyP9YSCVSSoVnymrwPth6"} />
            </div>
          </div>
        </section>

        {/* Never sees. */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <p className="eyebrow">
            <b>05</b> What Herald never sees
          </p>
          <ul className="mt-8 flex flex-col gap-1">
            {NEVER.map((x) => (
              <li key={x} className="font-serif text-[clamp(2.4rem,8vw,6.5rem)] leading-[0.95] text-text-2 uppercase">
                <span className="strike">{x}</span>
              </li>
            ))}
          </ul>
          <p className="mt-10 max-w-2xl text-lg leading-relaxed text-text-2">
            The owner proves one thing with Concordium ID: that they&apos;re over 18. The proof is zero-knowledge, so Herald never sees the birthday. That&apos;s it.
          </p>
        </section>

        {/* For builders. */}
        <section className="border-t border-divider">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
            <p className="eyebrow">
              <b>06</b> For your API
            </p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <h2 className="max-w-3xl font-serif text-[clamp(2.2rem,6vw,4.5rem)] leading-[0.9] uppercase">Put Herald in front of your API</h2>
              <Link href="/publish" className="btn-press inline-flex items-center gap-2 rounded-full bg-seal px-6 py-3.5 font-medium text-on-seal no-underline hover:bg-seal-hover">
                Set up your door <span className="arrow" aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="mt-4 max-w-2xl text-lg text-text-2">Two ways in. A free check you call from any stack, or the full door with payment.</p>
            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              {[
                ["The free check", CHECK_SNIPPET],
                ["The full door", DOOR_SNIPPET],
              ].map(([t, code]) => (
                <div key={t} className="min-w-0 overflow-hidden rounded-2xl border border-divider bg-surface">
                  <p className="flex items-center gap-2 border-b border-divider px-4 py-3 font-mono text-xs tracking-[0.12em] text-text-2 uppercase">
                    <span className="h-2 w-2 rounded-full bg-seal" aria-hidden="true" />
                    {t}
                  </p>
                  <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-6 text-text">
                    <code>{code}</code>
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
