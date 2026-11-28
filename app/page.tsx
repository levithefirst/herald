import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BadgeChecker } from "@/components/BadgeChecker";
import { FrontDoor } from "@/components/FrontDoor";
import { Curl402 } from "@/components/Curl402";
import { X402_EXACT_URL, X402_SPEC_URL } from "@/lib/examples";
import { frontDoorData } from "@/lib/firstpaint";

export const dynamic = "force-dynamic";

const CHECK_SNIPPET = `// Put Herald in front of any API: one free call per request.
const badge = req.headers["x-agent-badge"];
const r = await fetch(\`https://useherald.vercel.app/api/check/\${badge}\`);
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

const res = await pay("https://useherald.vercel.app/api/door/headline",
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

export default async function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        {/* Hero: the pitch on vellum, beside the hall door from the logo. */}
        <section className="vellum overflow-hidden border-b border-divider">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16 lg:pt-20 lg:pb-24">
            <div>
              <p className="eyebrow">
                <b>●</b> Concordium testnet · Trusted Agents Hackathon
              </p>
              <h1 className="mt-6 font-serif text-[clamp(2.9rem,7.4vw,5.9rem)] leading-[0.98] font-semibold tracking-[-0.025em] text-balance">
                The doorman for <em className="text-seal not-italic">AI agents.</em>
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-relaxed sm:text-xl">
                Herald checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href="/door" className="btn-press inline-flex items-center gap-2 rounded-sm bg-seal px-6 py-3.5 font-medium text-on-seal no-underline hover:bg-seal-hover">
                  Watch the door <span className="arrow" aria-hidden="true">→</span>
                </Link>
                <a href="#check" className="font-medium text-text underline decoration-seal decoration-2 underline-offset-[6px]">
                  Check a badge
                </a>
              </div>
            </div>
            <div className="scene mx-auto w-full max-w-[300px] pl-6 sm:max-w-[420px] lg:mr-6" aria-hidden="true">
              <div className="hall-door">
                <div className="hall-frame">
                  <div className="hall-light" />
                  <div className="hall-agent" />
                  <div className="hall-leaf" />
                  <div className="hall-jamb">
                    <span className="hall-knob" />
                  </div>
                </div>
                <div className="ticks">
                  <p className="tick"><i>✓</i>Badge checked on chain</p>
                  <p className="tick"><i>✓</i>A person stands behind it</p>
                  <p className="tick"><i>✓</i>Paid 7 CCD, zero gas</p>
                </div>
                <div className="wax">
                  <p>
                    <span>ADMITTED</span>
                    <small>HERALD</small>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Why: the problem in my own words. */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid gap-8 lg:grid-cols-[13rem_1fr]">
            <p className="eyebrow">
              <b>I.</b> Why I built it
            </p>
            <div>
              <p className="max-w-3xl font-serif text-[clamp(1.75rem,3.6vw,2.75rem)] leading-[1.15] font-semibold tracking-[-0.01em]">
                Stop guessing which AI crawlers to block. Let the accountable ones pay you per page, and leave everyone else on your free tier.
              </p>
              <p className="mt-8 max-w-2xl text-lg leading-relaxed text-text-2">
                I built Herald for @ConcordiumNet, and the idea is pretty simple: what if every AI agent that knocked on your API had to show you that a real, accountable person stands behind it, before it could pay to get in? On Concordium every account comes from an identity an Identity Provider checked, and the owner can prove that in zero knowledge, without showing anything personal. Herald asks for that proof, then makes the agent pay from its own wallet. You learn that someone is accountable. You never learn who.
              </p>
            </div>
          </div>
        </section>

        {/* The live door, real runs. */}
        <section className="rule-double">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <p className="eyebrow mb-6">
              <b>II.</b> The door, tonight
            </p>
            <FrontDoor initial={await frontDoorData()} />
          </div>
        </section>

        {/* How it works: a ledger, three rows. */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <p className="eyebrow">
            <b>III.</b> How it works
          </p>
          <h2 className="mt-4 font-serif text-[clamp(2.2rem,5vw,3.75rem)] leading-[1] font-semibold tracking-[-0.02em]">Badge. Pay. Enter.</h2>
          <ol className="mt-12 border-t border-divider">
            {STEPS.map((s, i) => (
              <li key={s.title} className="group grid gap-4 border-b border-divider py-8 md:grid-cols-[8rem_14rem_1fr] md:gap-8 md:py-10">
                <p className="font-serif text-6xl leading-none font-semibold text-seal md:text-7xl">{["i", "ii", "iii"][i]}.</p>
                <h3 className="font-serif text-3xl font-semibold">{s.title}</h3>
                <div>
                  <p className="max-w-2xl text-lg leading-relaxed text-text-2">{s.body}</p>
                  <p className="mt-4 font-mono text-xs tracking-[0.1em] text-text uppercase">{s.piece}</p>
                  {s.title === "Pay" ? (
                    <aside className="mt-5 max-w-2xl border-l-2 border-seal bg-surface-2 px-4 py-3" data-testid="x402-callout">
                      <p className="font-mono text-xs tracking-[0.12em] text-seal uppercase">The x402 spec</p>
                      <p className="mt-1 text-sm text-text-2">
                        The 402 is plain x402: an HTTP <code className="font-mono">402 Payment Required</code> with a <code className="font-mono">PAYMENT-REQUIRED</code> header (scheme <code className="font-mono">exact</code>, version 2), and the paid retry carries a <code className="font-mono">PAYMENT-SIGNATURE</code>. Read the{" "}
                        <a href={X402_SPEC_URL} target="_blank" rel="noreferrer">
                          x402 spec: HTTP 402
                        </a>{" "}
                        and the{" "}
                        <a href={X402_EXACT_URL} target="_blank" rel="noreferrer">
                          exact scheme
                        </a>
                        .
                      </p>
                    </aside>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
          <figure className="mt-16 grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-start">
            <blockquote className="font-serif text-[clamp(2rem,4vw,3.1rem)] leading-[1.05] font-semibold">
              A badge is public. <span className="text-seal">Paying is the proof.</span>
            </blockquote>
            <p className="max-w-2xl text-lg leading-relaxed text-text-2">
              Anyone can copy a badge. The payment is signed by the payer&apos;s key, and Herald only settles it if the signer is the wallet the badge&apos;s owner registered on chain. A stranger waving a copied badge passes the free check and is stopped at the till, before any money moves.
            </p>
          </figure>
        </section>

        {/* Try it: the free check. */}
        <section id="check" className="scroll-mt-8 border-y border-divider bg-surface-2">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
            <div>
              <p className="eyebrow"><b>IV.</b> Try it</p>
              <h2 className="mt-4 font-serif text-[clamp(2.2rem,5vw,3.75rem)] leading-[1] font-semibold tracking-[-0.02em]">Check a badge</h2>
              <p className="mt-4 max-w-md text-lg text-text-2">Paste any agent badge from the Concordium testnet registry. This runs the free part of the door, steps 1 to 7. Nothing is paid.</p>
            </div>
            <div className="rounded-sm border border-divider bg-surface p-4 text-text shadow-[0_20px_40px_-28px_rgba(26,20,22,0.4)] sm:p-6">
              <BadgeChecker example={process.env.VISITOR_BADGED_BADGE || "JyP9YSCVSSoVnymrwPth6"} />
            </div>
          </div>
        </section>

        {/* Never sees. */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <p className="eyebrow">
            <b>V.</b> What Herald never sees
          </p>
          <ul className="mt-8 flex flex-col gap-1">
            {NEVER.map((x) => (
              <li key={x} className="font-serif text-[clamp(2.2rem,6.5vw,5rem)] leading-[1.05] font-semibold text-text-2">
                <span className="strike">{x}</span>
              </li>
            ))}
          </ul>
          <p className="mt-10 max-w-2xl text-lg leading-relaxed text-text-2">
            The owner proves one thing: that a real, accountable person stands behind the agent. It&apos;s a zero-knowledge Concordium ID proof, so Herald never sees anything personal. That&apos;s it.
          </p>
        </section>

        {/* For builders. */}
        <section className="border-t border-divider">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
            <p className="eyebrow">
              <b>VI.</b> For your API
            </p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <h2 className="max-w-3xl font-serif text-[clamp(2.2rem,5vw,3.75rem)] leading-[1] font-semibold tracking-[-0.02em]">Put Herald in front of your API</h2>
              <Link href="/publish" className="btn-press inline-flex items-center gap-2 rounded-sm bg-seal px-6 py-3.5 font-medium text-on-seal no-underline hover:bg-seal-hover">
                Set up your door <span className="arrow" aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="mt-8">
              <h3 className="font-serif text-2xl font-semibold">See the 402 yourself</h3>
              <div className="mt-3">
                <Curl402 />
              </div>
            </div>
            <p className="mt-10 max-w-2xl text-lg text-text-2">Two ways in. A free check you call from any stack, or the full door with payment.</p>
            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              {[
                ["The free check", CHECK_SNIPPET],
                ["The full door", DOOR_SNIPPET],
              ].map(([t, code]) => (
                <div key={t} className="min-w-0 overflow-hidden rounded-sm border border-divider bg-surface">
                  <p className="flex items-center gap-2 border-b border-divider px-4 py-3 font-mono text-xs tracking-[0.12em] text-text-2 uppercase">
                    <span className="h-2.5 w-2.5 rounded-full bg-seal" aria-hidden="true" />
                    {t}
                  </p>
                  <pre className="overflow-x-auto bg-[#1A1416] p-4 font-mono text-[12.5px] leading-6 text-[#F6F1EC]">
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
