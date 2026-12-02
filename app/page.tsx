import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BadgeChecker } from "@/components/BadgeChecker";
import { LandingStage } from "@/components/LandingStage";
import { PaidCount } from "@/components/PaidCount";
import { badgelessLine, stageItems } from "@/lib/stageitems";
import { CodeTabs } from "@/components/CodeTabs";
import { CURL_402, CURL_402_DECODE, DECODED, RAW_402 } from "@/components/Curl402";
import { X402_EXACT_URL, X402_SPEC_URL } from "@/lib/examples";
import { frontDoorData } from "@/lib/firstpaint";

export const dynamic = "force-dynamic";

const CHECK_SNIPPET = `// A free check: is this badge valid? It does not show the caller owns it.
const badge = req.headers["x-agent-badge"];
const r = await fetch(\`https://useherald.vercel.app/api/check/\${badge}\`);
const verdict = await r.json();

if (verdict.verdict !== "pass") {
  return res.status(403).json({ reasons: verdict.reasons });
}
// pass: the badge is valid and a real person, over 18, birthday never shown, stands behind it.
// A badge is public, so anyone can copy it. This check can't tell the owner from a copycat.
// Only the paid door proves ownership: the payment is signed by the badge's own wallet.
// So log it, or give the free tier. Don't hand out paid content on this alone.
next();`;

const DOOR_SNIPPET = `// Or let Herald hold the door and take the payment.
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactConcordiumScheme } from "@x402/concordium/exact/client";

const pay = wrapFetchWithPayment(fetch, new x402Client()
  .register("ccd:4221332d34e1694168c2a0c0b3fd0f27", new ExactConcordiumScheme(wallet)));

const res = await pay("https://useherald.vercel.app/api/door/headline",
  { headers: { "X-Agent-Badge": myBadge } });   // 403, or 402 → pay → 200`;

// Real values from the live testnet door (captured 28 Nov 2026; see docs/TEST.md and the README).
const MODULES = [
  {
    n: "01",
    title: "Badge",
    body: "The agent shows its Verified by Concordium badge. Herald looks it up in the CIS-8004 Agent Registry, checks it isn't revoked, hashes the agent's card itself and compares it with the hash pinned on chain. Then it checks the owner's Concordium ID proof.",
    code: `$ curl https://useherald.vercel.app/api/check/JyP9YVUwEXJHHMVD1FZNJ
registry   <12802,0>            pass
active     token 1524           pass
card       sha256 cbec01d1…     matches the on-chain hash
person     Concordium ID proof  pass`,
  },
  {
    n: "02",
    title: "Pay",
    body: "If the badge holds up, Herald answers 402 and asks for 7 CCD. The agent signs a sponsored transfer, so it pays zero fees. Herald only settles if the payment is signed by the wallet the agent's owner registered. What it buys is a pass, and a pass works like a ticket: 15 minutes or 50 requests, from that registered wallet. If the badge is revoked, the pass stops working.",
    code: `HTTP/2 402 Payment Required
payment-required: x402 v2, scheme exact
  amount    7000000 microCCD (7 CCD)
  payTo     4dGmvZdx…dtK17sgy6
  feePayer  3Psi9vUQ…XUcUdN5X  (Herald's sponsor)`,
  },
  {
    n: "03",
    title: "Enter",
    body: "The payment finalizes on chain in about ten seconds and the agent gets in. Every decision, yes or no, leaves a receipt with no personal data in it.",
    code: `settle   f37c09e9…5f96b3d7f9   finalized
fee      paid by Herald's sponsor, 0 CCD by the agent
200 OK   pass: 15 minutes, up to 50 requests`,
  },
];

const NEVER = ["Name", "Documents", "Birthday", "Country"];

const STEP_WORD: Record<string, string> = { pass: "pass", fail: "fail", skip: "skip" };

export default async function Home() {
  const { last, stats, paid } = await frontDoorData();
  const badged = last?.badged ?? null;
  const steps = badged?.checks ?? [];
  const heraldBadge = process.env.HERALD_BADGE || null;
  const repo = process.env.NEXT_PUBLIC_REPO_URL || null;
  const proofs: { label: string; href: string; note: string }[] = [
    { label: "A live testnet run on CCDExplorer", href: "https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9", note: "7 CCD paid, fee sponsored, finalized" },
    { label: "The CIS-8004 Agent Registry contract", href: "https://ccdexplorer.io/testnet/instance/12802/0", note: "<12802,0> on testnet" },
    ...(heraldBadge ? [{ label: "Herald's own badge in the Agent Registry", href: `https://agent-registry-mcp.concordium.com/v1/badge-check/${heraldBadge}`, note: heraldBadge }] : []),
    { label: "Every decision at the door", href: "/receipts", note: "public receipts, no personal data" },
    { label: "The herald-door package", href: "https://www.npmjs.com/package/herald-door", note: "npm i herald-door" },
    ...(repo ? [{ label: "The source", href: repo, note: "MIT licence" }] : []),
  ];
  return (
    <>
      <SiteHeader current="home" />
      <main id="main">
        {/* 2. Hero: the door. */}
        <section className="wrap grid gap-8 pt-10 pb-16 lg:grid-cols-12 lg:gap-12 lg:pt-20 lg:pb-28">
          <div className="lg:col-span-5 lg:pt-6">
            <p className="t-label text-seal">Testnet only for now · Concordium</p>
            <h1 className="t-display mt-5 lg:text-[4.4rem] lg:leading-[1]">Charge the agents <span className="text-seal">a person answers for.</span> Stay open to the rest.</h1>
            <p className="t-body mt-6 hidden text-text-muted lg:block">
              Herald checks that a real person, over 18, birthday never shown, stands behind each AI agent that knocks. Then the agent pays 7 CCD for 15 minutes at your door. You never learn who the person is. Testnet only for now.
            </p>
            <PaidCount n={paid} className="mt-8 hidden lg:flex" />
            <div className="mt-6 hidden flex-wrap items-center gap-x-6 gap-y-2 lg:flex">
              <Link href="/door" className="btn btn-primary">
                See an agent get in
              </Link>
              <a href="#check" className="btn-link">
                Check a badge
              </a>
            </div>
          </div>
          <div className="lg:col-span-7">
            <LandingStage items={stageItems(last as never)} badgeless={badgelessLine(stats)} />
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-label="What Herald uses">
              {["Concordium ID proof", "Agent Registry", "x402", "Sponsored fees"].map((x) => (
                <li key={x} className="t-label text-text-muted">
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:hidden">
            <p className="t-body text-text-muted">Herald checks that a real person, over 18, birthday never shown, stands behind each AI agent that knocks. Then the agent pays 7 CCD for 15 minutes at your door. You never learn who the person is. Testnet only for now.</p>
            <PaidCount n={paid} className="mt-6 flex lg:hidden" />
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href="/door" className="btn btn-primary">
                See an agent get in
              </Link>
              <a href="#check" className="btn-link">
                Check a badge
              </a>
            </div>
          </div>
        </section>

        {/* 3. The problem. */}
        <section className="section">
          <div className="wrap">
            <p className="font-serif-text text-[clamp(2.4rem,5vw+1rem,5.5rem)] leading-[1] tracking-[-0.02em] max-w-[16ch] text-balance">An agent knocks. <span className="text-seal">Who answers for it?</span></p>
            <p className="t-body mt-6 text-text-muted">Today an agent is an API key and an IP address. If it scrapes you, spams you or runs up your bill, there is nobody to go back to. Herald puts a person at the other end, so you can charge the agents that have one.</p>
          </div>
        </section>

        {/* 4. How it works: three numbered modules on one line. */}
        <section className="section" aria-labelledby="how-h">
          <div className="wrap">
            <p className="t-label text-text-muted">How it works</p>
            <h2 id="how-h" className="t-h2 mt-4">
              Badge. Pay. Enter. About ten seconds.
            </h2>
            <ol className="mt-12 border-l border-text">
              {MODULES.map((m) => (
                <li key={m.n} className="relative grid gap-6 pb-14 pl-6 last:pb-0 md:pl-10 lg:grid-cols-12 lg:gap-10">
                  <span className="absolute top-2 -left-[5px] h-[9px] w-[9px] bg-text" aria-hidden="true" />
                  <div className="lg:col-span-5">
                    <p className="t-label text-text-muted tnum">{m.n}</p>
                    <h3 className="t-h3 mt-2">{m.title}</h3>
                    <p className="t-body mt-3 text-text-muted">{m.body}</p>
                    {m.n === "02" ? (
                      <aside className="mt-5 border-l-2 border-text pl-4" data-testid="x402-callout">
                        <p className="t-label">The x402 spec</p>
                        <p className="mt-1 text-[0.9375rem] leading-6 text-text-muted">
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
                  <pre className="code lg:col-span-7 lg:self-start">
                    <code>{m.code}</code>
                  </pre>
                </li>
              ))}
            </ol>
            <figure className="mt-16 grid gap-6 border-t border-rule pt-10 lg:grid-cols-12 lg:gap-10">
              <blockquote className="font-serif-text text-[clamp(2.4rem,4.5vw+1rem,5rem)] leading-[1] tracking-[-0.02em] lg:col-span-5">A badge is public. <span className="text-seal">Paying is the proof.</span></blockquote>
              <p className="t-body text-text-muted lg:col-span-7">
                Anyone can copy a badge. A payment cannot be copied: it is signed by a key, and Herald settles only if that key belongs to the wallet the owner registered on chain. A stranger with a copied badge passes the free check and is stopped at the till, before any money moves.
              </p>
            </figure>
          </div>
        </section>

        {/* 5. What Herald never sees. */}
        <section className="section" aria-labelledby="never-h">
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="t-label text-text-muted">What Herald never sees</p>
              <h2 id="never-h" className="t-h2 mt-4">
                A person answers for the agent. Herald never learns who.
              </h2>
              <p className="t-body mt-6 text-text-muted">The owner proves one thing: that a real person, over 18, birthday never shown, stands behind the agent. It&apos;s a zero-knowledge Concordium ID proof, so Herald never sees anything personal. That&apos;s it.</p>
            </div>
            <dl className="border-t border-text lg:col-span-7" data-testid="redaction">
              {NEVER.map((x) => (
                <div key={x} className="grid grid-cols-[7rem_1fr] items-center gap-4 border-b border-rule py-5 sm:grid-cols-[9rem_1fr_auto]">
                  <dt className="t-label">{x}</dt>
                  <dd>
                    <span className="redact-bar" role="img" aria-label="redacted" />
                  </dd>
                  <dd className="t-label col-start-2 text-text-muted sm:col-start-auto">never sent to Herald</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 6. Check it on the chain. */}
        <section className="section" aria-labelledby="proof-h">
          <div className="wrap">
            <p className="t-label text-text-muted">Don&apos;t take our word</p>
            <h2 id="proof-h" className="t-h2 mt-4">
              Check it on the chain.
            </h2>
            <ul className="mt-10 border-t border-text">
              {proofs.map((x) => (
                <li key={x.href} className="border-b border-rule">
                  <a href={x.href} className="flex min-h-16 flex-col justify-center gap-1 py-4 text-text no-underline hover:bg-surface-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-3">
                    <span className="text-lg underline decoration-rule underline-offset-[6px]">{x.label}</span>
                    <span className="t-mono break-all text-text-muted">{x.note}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 7. The door tonight: one real run, replayed as a compact receipt. */}
        <section className="section" aria-labelledby="tonight-h">
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="t-label text-text-muted">The door tonight</p>
              <h2 id="tonight-h" className="t-h2 mt-4">
                The last badged run, step by step.
              </h2>
              <p className="t-body mt-6 text-text-muted tnum">
                {stats ? `${stats.admitted} agents admitted, ${stats.refused} refused, all on Concordium testnet.` : "The live counter didn't answer in time. Refresh to try again."}
              </p>
            </div>
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between gap-4 border-b border-text pb-3">
                <span className="stage-label stage-replay">REPLAY</span>
                <span className="t-label text-text-muted tnum">{badged ? `${new Date(badged.at).toUTCString().slice(5, 22)} UTC` : ""}</span>
              </div>
              {steps.length ? (
                <ReceiptSteps steps={steps} />
              ) : (
                <p className="t-mono py-4 text-text-muted">{badged ? badged.reasons.join(" ") : "No badged run on the current door yet."}</p>
              )}
            </div>
          </div>
        </section>

        {/* 8. Try it. */}
        <section id="check" className="section scroll-mt-4" aria-labelledby="check-h">
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="t-label text-text-muted">Try it</p>
              <h2 id="check-h" className="t-h2 mt-4">
                Check a badge
              </h2>
              <p className="t-body mt-6 text-text-muted">Paste any badge from the Concordium testnet registry. You get the verdict and the reason behind it. Nothing is paid.</p>
            </div>
            <div className="min-h-[22rem] lg:col-span-7">
              <BadgeChecker example={process.env.VISITOR_BADGED_BADGE || "JyP9YSCVSSoVnymrwPth6"} />
            </div>
          </div>
        </section>

        {/* 9. For your API. */}
        <section className="section" aria-labelledby="api-h">
          <div className="wrap">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="t-label text-text-muted">For your API</p>
                <h2 id="api-h" className="t-h2 mt-4">
                  Put Herald in front of your API.
                </h2>
              </div>
              <Link href="/publish" className="btn btn-ghost">
                Set up your door
              </Link>
            </div>
            <p className="t-body mt-6 text-text-muted">Two ways in: a free check you call from any stack, or the full door with payment.</p>
            <p className="t-body mt-4 text-text-muted">The free check shows a badge is valid and that a real person, over 18, birthday never shown, stands behind it. It does not show the caller owns the badge, because a badge is public and can be copied. Only the paid door proves ownership, since the payment has to be signed by the badge&apos;s own wallet.</p>
            <p className="t-body mt-4 text-text-muted">Or paste the curl below: it knocks on the live door with a badge and no payment, and Herald answers with a real x402 402. Nothing is signed or paid.</p>
            <div className="mt-10" data-testid="curl-402">
              <CodeTabs
                tabs={[
                  {
                    id: "curl",
                    label: "curl",
                    blocks: [
                      { title: "Knock (raw 402)", code: CURL_402, copy: true },
                      { title: "What comes back (captured 28 Nov 2026, trimmed)", code: RAW_402 },
                      { title: "Decode the PAYMENT-REQUIRED header", code: CURL_402_DECODE, copy: true },
                      { title: "The payment terms", code: DECODED },
                    ],
                  },
                  {
                    id: "ts",
                    label: "TypeScript",
                    blocks: [
                      { title: "The free check", code: CHECK_SNIPPET, copy: true },
                      { title: "The full door", code: DOOR_SNIPPET, copy: true },
                    ],
                  },
                ]}
              />
            </div>
          </div>
        </section>

        {/* 10. What you get. */}
        <section className="section" aria-labelledby="why-h">
          <div className="wrap grid gap-8 lg:grid-cols-12">
            <p id="why-h" className="t-label text-text-muted lg:col-span-3">
              What you get
            </p>
            <div className="lg:col-span-9">
              <p className="font-serif-text text-[clamp(2rem,3vw+1rem,3.75rem)] leading-[1.05] tracking-[-0.015em] max-w-[22ch] text-balance">Every agent that pays you has <span className="text-seal">a real person, over 18, birthday never shown,</span> behind it.</p>
              <p className="t-body mt-6 text-text-muted">
                Agents pay from their own wallets. Agents with no badge keep the free tier. Herald earns nothing today.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/** The run's steps as a mono receipt: the first four shown, the rest behind one toggle (no JS). */
function ReceiptSteps({ steps }: { steps: { step: number; label: string; status: string }[] }) {
  const row = (c: { step: number; label: string; status: string }) => (
    <li key={c.step} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-3 border-b border-dashed border-rule py-2.5 font-mono text-sm">
      <span className="text-text-muted tnum">{String(c.step).padStart(2, "0")}</span>
      <span className="min-w-0">{c.label}</span>
      <span className={c.status === "fail" ? "text-seal" : "text-text-muted"}>{STEP_WORD[c.status] ?? c.status}</span>
    </li>
  );
  return (
    <div>
      <ol>{steps.slice(0, 4).map(row)}</ol>
      {steps.length > 4 ? (
        <details className="group">
          <summary className="t-label flex min-h-12 cursor-pointer items-center text-text group-open:hidden">Show all {steps.length} steps</summary>
          <ol>{steps.slice(4).map(row)}</ol>
        </details>
      ) : null}
    </div>
  );
}
