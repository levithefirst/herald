import Link from "next/link";

const NAV = [
  { href: "/door", label: "Door" },
  { href: "/crawl", label: "Dispatch" },
  { href: "/receipts", label: "Receipts" },
  { href: "/agents", label: "Register" },
  { href: "/publish", label: "Publish" },
];

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  return (
    <header className="border-b border-divider">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center" aria-label="Herald home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dark ? "/brand/herald-lockup-dark.svg" : "/brand/herald-lockup.svg"} alt="Herald" width={128} height={30} className="h-7 w-auto" />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap justify-end gap-x-4 gap-y-1 font-mono text-[11px] tracking-[0.2em] uppercase sm:gap-x-6">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="py-1 text-text-2 no-underline decoration-seal underline-offset-[6px] hover:text-text hover:underline">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
