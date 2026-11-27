import Link from "next/link";

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  return (
    <header className="border-b border-divider">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center" aria-label="Herald home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dark ? "/brand/herald-lockup-dark.svg" : "/brand/herald-lockup.svg"} alt="Herald" width={128} height={30} className="h-7 w-auto" />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-sm">
          <Link href="/door" className="text-text no-underline hover:underline">
            Door
          </Link>
          <Link href="/crawl" className="text-text no-underline hover:underline">
            Dispatch
          </Link>
          <Link href="/receipts" className="text-text no-underline hover:underline">
            Receipts
          </Link>
          <Link href="/agents" className="text-text no-underline hover:underline">
            Register
          </Link>
          <Link href="/publish" className="text-text no-underline hover:underline">
            Publish
          </Link>
        </nav>
      </div>
    </header>
  );
}
