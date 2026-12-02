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
import { PINNED_PAID_RUN } from "@/lib/pinnedpaid";
import { AdmissionPlate } from "@/components/AdmissionPlate";
import { CheckRail } from "@/components/CheckRail";
import { PaidFlow } from "@/components/PaidFlow";
import type { Receipt } from "@/lib/receipts";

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
  // The hero shows a real paid run: the live door's last badged run when it settled its own payment, else the pinned copy of receipt e3858eba.
  const paidRun: Receipt = badged && badged.txHash && badged.checks?.some((c) => c.id === "settle" && c.status === "pass") ? (badged as Receipt) : PINNED_PAID_RUN;
  const steps = badged?.checks ?? [];
  const settle = paidRun.checks.find((c) => c.id === "settle");
  const feeCcd = Number((settle?.evidence as Record<string, unknown> | undefined)?.sponsorFeeMicroCcd ?? 0) / 1e6;
  const heraldBadge = process.env.HERALD_BADGE || null;
  const repo = process.env.NEXT_PUBLIC_REPO_URL || null;
  const proofs: { label: string; href: string; note: string; kind: string }[] = [
    { kind: "Transaction", label: "A live testnet run on CCDExplorer", href: "https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9", note: "7 CCD paid, fee sponsored, finalized" },
    { kind: "Contract", label: "The CIS-8004 Agent Registry contract", href: "https://ccdexplorer.io/testnet/instance/12802/0", note: "<12802,0> on testnet" },
    ...(heraldBadge ? [{ kind: "Badge", label: "Herald's own badge in the Agent Registry", href: `https://agent-registry-mcp.concordium.com/v1/badge-check/${heraldBadge}`, note: heraldBadge }] : []),
    { kind: "Ledger", label: "Every decision at the door", href: "/receipts", note: "public receipts, no personal data" },
    { kind: "Package", label: "The herald-door package", href: "https://www.npmjs.com/package/herald-door", note: "npm i herald-door" },
    ...(repo ? [{ kind: "Source", label: "The source", href: repo, note: "MIT licence" }] : []),
  ];
  return (
    <>
      <SiteHeader current="home" />
      <main id="main">
        {/* 1. Hero: the pitch on vellum, the last real paid run as the art. */}
        <section className="hero">
          <div className="wrap hero-grid">
            <div className="hero-head">
              <p className="t-label hero-kicker">
                <span className="kick-dot" aria-hidden="true" />
                Testnet only for now · Concordium
              </p>
              <h1 className="t-mega mt-6">
                Charge the agents <span className="text-seal">a person answers for.</span>
              </h1>
            </div>
            <div className="hero-body">
              <p className="hero-sub">
                Herald checks that a real person, over 18, birthday never shown, stands behind each AI agent that knocks on your API. Then the agent pays 7 CCD for a pass. Everyone else keeps your free tier, and you never learn who the person is.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
                <Link href="/door" className="btn btn-primary btn-lg">
                  See an agent get in <span className="btn-arrow" aria-hidden="true">→</span>
                </Link>
                <a href="#check" className="btn-link">
                  Check a badge
                </a>
              </div>
              <PaidCount n={paid} className="paidcount mt-10 flex" />
              <dl className="hero-facts">
                <div>
                  <dt className="t-label">Pass</dt>
                  <dd className="tnum">7 CCD</dd>
                </div>
                <div>
                  <dt className="t-label">Lasts</dt>
                  <dd className="tnum">15 min</dd>
                </div>
                <div>
                  <dt className="t-label">Checks</dt>
                  <dd className="tnum">11</dd>
                </div>
              </dl>
            </div>
            <div className="hero-art">
              <AdmissionPlate run={paidRun} />
            </div>
          </div>
        </section>

        {/* 2. The problem, as one statement. */}
        <section className="statement">
          <div className="wrap grid gap-8 lg:grid-cols-12">
            <p className="folio lg:col-span-2" aria-hidden="true">01</p>
            <div className="lg:col-span-10">
              <p className="t-statement">
                An agent knocks on your API. <span className="text-text-muted">Today it is an API key and an IP address. If it scrapes you, spams you or runs up your bill, there is nobody to go back to.</span>
              </p>
            </div>
          </div>
        </section>

        {/* 3. How it works: the eleven checks as a rail, then the three moves. */}
        <section className="section-pad" aria-labelledby="how-h">
          <div className="wrap">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="t-label text-text-muted">
                  <span className="folio-sm">02</span> How it works
                </p>
                <h2 id="how-h" className="t-h1 mt-4">
                  Eleven checks. About ten seconds.
                </h2>
              </div>
              <p className="t-body text-text-muted lg:col-span-5">Every line below is from a real paid run on testnet. The free check stops at step 7. The paid door runs all eleven.</p>
            </div>
            <CheckRail checks={paidRun.checks} />

            <ol className="moves">
              {MODULES.map((m) => (
                <li key={m.n} className="move">
                  <div className="move-copy">
                    <p className="t-label text-seal tnum">{m.n}</p>
                    <h3 className="t-h2 mt-2">{m.title}</h3>
                    <p className="t-body mt-4 text-text-muted">{m.body}</p>
                    {m.n === "02" ? (
                      <aside className="callout mt-6" data-testid="x402-callout">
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
                  <div className="move-art">
                    <div className="term">
                      <div className="term-bar" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <span className="t-label">{m.n === "01" ? "the free check" : m.n === "02" ? "the 402" : "settlement"}</span>
                      </div>
                      <pre className="term-body">
                        <code>{m.code}</code>
                      </pre>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 4. The hall: the live door replay, the money flow, the proof line. */}
        <section className="dark hallband" aria-labelledby="tonight-h">
          <div className="wrap">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="t-label text-text-muted">
                  <span className="folio-sm">03</span> The door tonight
                </p>
                <h2 id="tonight-h" className="t-h1 mt-4">
                  Four visitors. <span className="text-seal">One pays.</span>
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="t-body text-text-muted tnum">
                  {stats ? `${stats.admitted} agents admitted, ${stats.refused} refused, all on Concordium testnet.` : "The live counter didn't answer in time. Refresh to try again."}
                </p>
              </div>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-12 lg:gap-8">
              <div className="lg:col-span-7">
                <div className="lift">
                  <LandingStage items={stageItems(last as never)} badgeless={badgelessLine(stats)} />
                </div>
                {steps.length ? (
                  <div className="mt-6">
                    <div className="flex items-center justify-between gap-4 border-b border-rule pb-3">
                      <span className="t-label text-text-muted">The last badged run, step by step</span>
                      <span className="t-label text-text-muted tnum">{badged ? `${new Date(badged.at).toUTCString().slice(5, 22)} UTC` : ""}</span>
                    </div>
                    <ReceiptSteps steps={steps} />
                  </div>
                ) : null}
              </div>
              <div className="lg:col-span-5">
                <p className="t-label text-text-muted">Where the 7 CCD went</p>
                <div className="mt-4 lg:sticky lg:top-8">
                  <PaidFlow feeCcd={feeCcd || 5.08} href={paidRun.explorerUrl} />
                  {stats ? (
                    <dl className="tally">
                      <div>
                        <dt className="t-label text-text-muted">Admitted</dt>
                        <dd className="tnum">{stats.admitted}</dd>
                      </div>
                      <div>
                        <dt className="t-label text-text-muted">Refused</dt>
                        <dd className="tnum text-seal">{stats.refused}</dd>
                      </div>
                    </dl>
                  ) : null}
                </div>
              </div>
            </div>
            <figure className="proofline">
              <blockquote className="t-mega-2">
                A badge is public. <span className="text-seal">Paying is the proof.</span>
              </blockquote>
              <p className="t-body text-text-muted">
                Anyone can copy a badge. A payment can&apos;t be copied: it is signed by a key, and Herald settles it only if that key is the wallet the badge&apos;s owner registered on chain. A stranger with a copied badge passes the free check and is stopped at the till, before any money moves.
              </p>
            </figure>
          </div>
        </section>

        {/* 5. What Herald never sees: the owner's papers, redacted. */}
        <section className="section-pad" aria-labelledby="never-h">
          <div className="wrap grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="t-label text-text-muted">
                <span className="folio-sm">04</span> What Herald never sees
              </p>
              <h2 id="never-h" className="t-h1 mt-4">
                A person answers for the agent. Herald never learns who.
              </h2>
              <p className="t-body mt-6 text-text-muted">The owner proves one thing: that a real person, over 18, birthday never shown, stands behind the agent. It&apos;s a zero-knowledge Concordium ID proof, so Herald never sees anything personal. That&apos;s it.</p>
            </div>
            <div className="lg:col-span-6 lg:col-start-7">
              <div className="papers">
                <div className="papers-back" aria-hidden="true" />
                <div className="papers-card">
                  <div className="papers-head">
                    <span className="t-label">Concordium ID</span>
                    <span className="t-label text-text-muted">what reaches Herald</span>
                  </div>
                  <dl className="papers-rows" data-testid="redaction">
                    {NEVER.map((x) => (
                      <div key={x} className="papers-row">
                        <dt className="t-label">{x}</dt>
                        <dd>
                          <span className="redact-bar" role="img" aria-label="redacted" />
                        </dd>
                        <dd className="t-label text-text-muted papers-note">never sent to Herald</dd>
                      </div>
                    ))}
                    <div className="papers-row is-proof">
                      <dt className="t-label">The proof</dt>
                      <dd className="papers-yes">yes</dd>
                      <dd className="text-sm text-text-muted papers-note">a real person, over 18, birthday never shown</dd>
                    </div>
                  </dl>
                  <div className="papers-stamp" aria-hidden="true">
                    <span>Proved</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Check it on the chain: every claim as a ticket you can open. */}
        <section className="section-pad tint" aria-labelledby="proof-h">
          <div className="wrap">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="t-label text-text-muted">
                  <span className="folio-sm">05</span> Don&apos;t take our word
                </p>
                <h2 id="proof-h" className="t-h1 mt-4">
                  Check it on the chain.
                </h2>
              </div>
            </div>
            <ul className="tickets">
              {proofs.map((x) => (
                <li key={x.href}>
                  <a href={x.href} className="ticket">
                    <span className="t-label text-seal">{x.kind}</span>
                    <span className="ticket-label">{x.label}</span>
                    <span className="ticket-note t-mono">{x.note}</span>
                    <span className="ticket-go" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 7. Try it: the desk. */}
        <section id="check" className="section-pad scroll-mt-4" aria-labelledby="check-h">
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="t-label text-text-muted">
                <span className="folio-sm">06</span> Try it
              </p>
              <h2 id="check-h" className="t-h1 mt-4">
                Check a badge
              </h2>
              <p className="t-body mt-6 text-text-muted">Paste any badge from the Concordium testnet registry. You get the verdict and the reason behind it, steps 1 to 7. Nothing is paid.</p>
            </div>
            <div className="min-h-[22rem] lg:col-span-7">
              <div className="desk">
                <BadgeChecker example={process.env.VISITOR_BADGED_BADGE || "JyP9YSCVSSoVnymrwPth6"} />
              </div>
            </div>
          </div>
        </section>

        {/* 8. For your API. */}
        <section className="section-pad border-t border-rule" aria-labelledby="api-h">
          <div className="wrap">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <p className="t-label text-text-muted">
                  <span className="folio-sm">07</span> For your API
                </p>
                <h2 id="api-h" className="t-h1 mt-4">
                  Put Herald in front of your API.
                </h2>
              </div>
              <div className="lg:col-span-5 lg:text-right">
                <Link href="/publish" className="btn btn-ghost">
                  Set up your door
                </Link>
              </div>
            </div>
            <div className="mt-8 grid gap-6 lg:grid-cols-12">
              <p className="t-body text-text-muted lg:col-span-6">Two ways in: a free check you call from any stack, or the full door with payment. Or paste the curl below: it knocks on the live door with a badge and no payment, and Herald answers with a real x402 402. Nothing is signed or paid.</p>
              <p className="t-body text-text-muted lg:col-span-6">The free check shows a badge is valid and that a real person, over 18, birthday never shown, stands behind it. It does not show the caller owns the badge, because a badge is public and can be copied. Only the paid door proves ownership, since the payment has to be signed by the badge&apos;s own wallet.</p>
            </div>
            <div className="mt-10 lift" data-testid="curl-402">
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

        {/* 9. Closer. */}
        <section className="closer" aria-labelledby="why-h">
          <div className="wrap">
            <p id="why-h" className="t-label text-text-muted">
              What you get
            </p>
            <p className="t-mega-2 mt-6 max-w-[20ch]">
              Every agent that pays you has <span className="text-seal">a real person, over 18, birthday never shown,</span> behind it.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link href="/door" className="btn btn-primary btn-lg">
                See an agent get in <span className="btn-arrow" aria-hidden="true">→</span>
              </Link>
              <span className="t-body text-text-muted">Agents pay from their own wallets. Agents with no badge keep the free tier. Herald earns nothing today.</span>
            </div>
            <PaidCount n={paid} className="paidcount mt-12 flex" />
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
