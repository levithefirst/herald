import Link from "next/link";

const NAV = [
  { href: "/door", label: "Door" },
  { href: "/crawl", label: "Dispatch" },
  { href: "/receipts", label: "Receipts" },
  { href: "/agents", label: "Register" },
  { href: "/publish", label: "Publish" },
];

// `dark` is kept for callers; the whole site is one dark theme now.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function SiteHeader({ dark = false }: { dark?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-divider bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-text no-underline" aria-label="Herald home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/herald-icon-dark.svg" alt="" width={28} height={28} className="h-7 w-7" />
          <span className="font-serif text-lg leading-none tracking-tight uppercase">Herald</span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap justify-end gap-x-1 gap-y-1 font-mono text-[11px] tracking-[0.12em] uppercase sm:text-xs">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-2 py-1.5 text-text-2 no-underline transition-colors hover:bg-surface-2 hover:text-text sm:px-3">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
