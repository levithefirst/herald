import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PublishForm } from "./PublishForm";
import { AttackTable } from "@/components/AttackTable";
import { FEE_SHORT_PHRASE } from "@/lib/fee";

export const metadata: Metadata = { title: "Put Herald in front of your site", description: "Charge accountable AI agents per page, keep your free readers, start in log-only mode. Your payTo, your price, your receipts." };

const NEXT = `// app/api/posts/[slug]/route.ts
import { heraldDoor, remoteCheckEngine } from "herald-door";

const door = heraldDoor({
  engine: remoteCheckEngine({ base: "https://useherald.vercel.app" }),
  priceMicroCcd: 7_000_000,          // 7 testnet CCD
  payTo: "<your testnet account>",
  mode: "log-only",                  // watch first, block nobody
});

export const GET = door.next(async (_req, ctx: { params: Promise<{ slug: string }> }) => {
  const { slug } = await ctx.params;
  const post = await loadPost(slug);
  return post ? { name: \`posts:\${slug}\`, description: post.title, produce: async () => post } : null;
});`;

const EXPRESS = `import { heraldDoor, remoteCheckEngine } from "herald-door";

const door = heraldDoor({
  engine: remoteCheckEngine({ base: "https://useherald.vercel.app" }),
  priceMicroCcd: 7_000_000,
  payTo: "<your testnet account>",
  mode: "log-only",
  onDecision: (d) => console.log(d.resource, d.badge, d.badgeValid),
});

app.get("/posts/:slug", door.express((req) => {
  const post = loadPost(req.params.slug);
  return post ? { name: \`posts:\${req.params.slug}\`, description: post.title, produce: async () => post } : null;
}));`;

function Code({ title, children }: { title: string; children: string }) {
  return (
    <div className="term mt-3">
      <div className="term-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span className="t-label">{title}</span>
      </div>
      <pre className="term-body">
        <code>{children}</code>
      </pre>
    </div>
  );
}

const GETS: [string, string][] = [
  ["Your own payTo", "Payments go straight to your account, not through mine."],
  ["Your own price", "In testnet CCD for now. The demo door asks 7 CCD for a pass."],
  ["Your own receipts", "Under your name, with an explorer link for every payment."],
  ["Log-only first", "Herald checks every badge it sees and tells you what it would have done, and serves your page as usual."],
];

export default function Publish() {
  return (
    <div className="min-h-dvh bg-bg text-text">
      <SiteHeader />
      <main id="main" className="break-words">
        <section className="hero">
          <div className="wrap grid gap-12 pt-10 pb-16 lg:grid-cols-12 lg:gap-8 lg:pt-20 lg:pb-28 lg:items-center">
            <div className="lg:col-span-7">
              <p className="t-label hero-kicker">
                <span className="kick-dot" aria-hidden="true" />
                For publishers · Testnet only for now
              </p>
              <h1 className="t-mega mt-6">
                Get paid by the agents <span className="text-seal">a person answers for.</span>
              </h1>
              <p className="hero-sub mt-7">
                AI agents read your pages anyway. With Herald, the ones that carry a Verified by Concordium badge can pay you per page, and everyone else keeps your free tier. I&apos;d start you in log-only mode, so nothing is blocked until your numbers say so.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
                <a href="#entry" className="btn btn-primary btn-lg">
                  Make your entry <span className="btn-arrow" aria-hidden="true">→</span>
                </a>
                <a href="#package" className="btn-link">
                  Or use the package
                </a>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="money" data-testid="publish-money">
                <p className="t-label text-text-muted">One pass, on the demo door</p>
                <dl className="money-rows">
                  <div>
                    <dt>The agent pays</dt>
                    <dd className="tnum">7.00 CCD</dd>
                  </div>
                  <div>
                    <dt>You receive</dt>
                    <dd className="tnum">7.00, the full price</dd>
                  </div>
                  <div>
                    <dt>The network fee</dt>
                    <dd className="tnum">{FEE_SHORT_PHRASE}, paid by Herald&apos;s sponsor</dd>
                  </div>
                  <div className="is-zero">
                    <dt>Herald earns</dt>
                    <dd className="tnum">0</dd>
                  </div>
                </dl>
                <p className="money-foot t-label text-text-muted">Testnet CCD. No publisher has signed up yet, so the first slot is open.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section-pad">
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="t-label text-text-muted">
                <span className="folio-sm">01</span> What you get
              </p>
              <h2 className="t-h1 mt-4">Your door, your money.</h2>
            </div>
            <ol className="gets lg:col-span-8">
              {GETS.map(([t, d], i) => (
                <li key={t} className="get">
                  <span className="get-n tnum">{String(i + 1).padStart(2, "0")}</span>
                  <span className="get-t">{t}</span>
                  <span className="get-d">{d}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="wrap mt-14">
            <p className="today" data-testid="publish-today">
              <strong>Where things stand today:</strong> <code className="font-mono">remoteCheckEngine</code> is log-only. It runs the free checks and records what it would have done. It never takes a payment and it doesn&apos;t gate your content. The paid lane today runs through Herald&apos;s publisher door at <code className="font-mono">/api/p/&lt;your slug&gt;</code>, which is Option 2 below.
            </p>
          </div>
        </section>

        <section className="section-pad" aria-labelledby="attacks-h">
          <div className="wrap">
            <p className="t-label text-text-muted">
              <span className="folio-sm">02</span> Measured
            </p>
            <h2 id="attacks-h" className="t-h1 mt-4">
              Five attacks. Three tries each.
            </h2>
            <p className="t-body mt-6 max-w-[62ch] text-text-muted">I ran the same five attacks three times against a naive API-key gate and against Herald&apos;s live testnet door. Here is how many each one stopped.</p>
            <div className="mt-10">
              <AttackTable />
            </div>
          </div>
        </section>

        <section className="section-pad tint">
          <div className="wrap grid gap-6 lg:grid-cols-12 lg:gap-8">
            <div id="package" className="station scroll-mt-4 lg:col-span-7">
              <p className="t-label text-seal">Option 1</p>
              <h2 className="t-h2 mt-2">The package, in your own server</h2>
              <p className="mt-3 text-base leading-7 text-text-muted">
                <code className="font-mono text-text">npm i herald-door</code> (<a href="https://www.npmjs.com/package/herald-door">on npm</a>). The free checks go to Herald&apos;s public <code className="font-mono">/api/check</code>; no keys. This is log-only: use it to see which badges visit you.
              </p>
              <Code title="Next.js">{NEXT}</Code>
              <Code title="Express">{EXPRESS}</Code>
            </div>
            <div id="entry" className="station scroll-mt-4 lg:col-span-5">
              <p className="t-label text-seal">Option 2</p>
              <h2 className="t-h2 mt-2">Herald in front of your site, no code (the paid lane)</h2>
              <p className="mt-3 text-base leading-7 text-text-muted">
                Herald can sit in front of your site as a reverse proxy at <code className="font-mono">/api/p/&lt;your slug&gt;/…</code>. Admitted requests are forwarded to your site; refused ones never reach it. Fill this in, then DM <a href="https://x.com/levithefirst">@levithefirst on X</a> with the entry it makes. Nothing is sent from this page.
              </p>
              <PublishForm />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
