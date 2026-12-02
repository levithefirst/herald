import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PublishForm } from "./PublishForm";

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

function Code({ children }: { children: string }) {
  return <pre className="mt-2 overflow-x-auto rounded-xl border border-divider bg-surface p-4 font-mono text-xs leading-relaxed">{children}</pre>;
}

export default function Publish() {
  return (
    <div className="min-h-dvh bg-bg text-text">
      <SiteHeader />
      <main id="main" className="mx-auto max-w-3xl px-4 pt-12 pb-16 sm:px-6 break-words">
        <p className="eyebrow mb-4"><b>●</b> For publishers</p>
        <h1 className="font-serif text-[clamp(2.75rem,7vw,5rem)] leading-[1] font-semibold tracking-[-0.02em]">Get paid by the agents <span className="text-seal">a person answers for.</span></h1>
        <p className="mt-3">
          AI agents read your pages anyway. With Herald, the ones that carry a Verified by Concordium badge can pay you per page, and everyone else keeps your free tier. I&apos;d start you in log-only mode, so nothing is blocked until your numbers say so.
        </p>

        <h2 className="mt-8 font-serif text-2xl font-semibold">What you get</h2>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5">
          <li>Your own payTo: payments go straight to your account, not through mine.</li>
          <li>Your own price, in testnet CCD for now.</li>
          <li>Receipts under your name, with an explorer link for every payment.</li>
          <li>Log-only mode first: Herald checks every badge it sees and tells you what it would have done, and serves your page as usual.</li>
        </ul>
        <p className="mt-3 border-l-2 border-text pl-4" data-testid="publish-today">
          <strong>Where things stand today:</strong> <code className="font-mono">remoteCheckEngine</code> is log-only. It runs the free checks and records what it would have done. It never takes a payment and it doesn&apos;t gate your content. The paid lane today runs through Herald&apos;s publisher door at <code className="font-mono">/api/p/&lt;your slug&gt;</code>, which is Option 2 below.
        </p>
        <p className="mt-3 text-sm text-text-2">Testnet only. No publisher has signed up yet; the first slot is open.</p>

        <h2 className="mt-8 font-serif text-2xl font-semibold">Option 1: the package, in your own server</h2>
        <p className="mt-2">
          <code className="font-mono">npm i herald-door</code> (<a href="https://www.npmjs.com/package/herald-door">on npm</a>). The free checks go to Herald&apos;s public <code className="font-mono">/api/check</code>; no keys. This is log-only: use it to see which badges visit you.
        </p>
        <h3 className="mt-4 font-semibold">Next.js</h3>
        <Code>{NEXT}</Code>
        <h3 className="mt-4 font-semibold">Express</h3>
        <Code>{EXPRESS}</Code>

        <h2 className="mt-8 font-serif text-2xl font-semibold">Option 2: Herald in front of your site, no code (the paid lane)</h2>
        <p className="mt-2">
          Herald can sit in front of your site as a reverse proxy at <code className="font-mono">/api/p/&lt;your slug&gt;/…</code>. Admitted requests are forwarded to your site; refused ones never reach it. Fill this in, then DM <a href="https://x.com/levithefirst">@levithefirst on X</a> with the entry it makes. Nothing is sent from this page.
        </p>
        <PublishForm />
      </main>
      <SiteFooter />
    </div>
  );
}
