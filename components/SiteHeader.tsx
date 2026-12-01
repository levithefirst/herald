import Link from "next/link";
import { Mark } from "./Mark";

const MAIN = [
  { href: "/#check", label: "Check a badge" },
  { href: "/receipts", label: "Receipts" },
  { href: "/agents", label: "Agents" },
];
const QUIET = [
  { href: "/crawl", label: "Dispatch" },
  { href: "/publish", label: "Publish" },
];

/** Wordmark left; on wide screens the main links, two quieter ones and the one primary button. On phones: wordmark, button, menu. */
export function SiteHeader({ current }: { dark?: boolean; current?: "door" | "home" | "receipts" | "agents" } = {}) {
  // /door has its own primary button (Run live test), so there the header's button steps down to ghost.
  const ctaClass = current === "door" ? "btn btn-ghost" : "btn btn-primary";
  const cta = current === "door" ? { href: "/#check", label: "Check a badge" } : { href: "/door", label: "Watch the door" };
  return (
    <header className="border-b border-rule">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex min-h-12 items-center gap-2.5 text-text no-underline" aria-label="Herald, home">
          <Mark size={26} id="hdr" />
          <span className="font-serif text-[1.375rem] leading-none font-semibold tracking-[0.01em]">Herald</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {MAIN.map((n) => (
            <Link key={n.href} href={n.href} className="text-[0.9375rem] text-text no-underline hover:underline hover:decoration-seal hover:underline-offset-[6px]">
              {n.label}
            </Link>
          ))}
          {QUIET.map((n) => (
            <Link key={n.href} href={n.href} className="t-label text-text-muted no-underline hover:text-text">
              {n.label}
            </Link>
          ))}
          <Link href={cta.href} className={ctaClass}>
            {cta.label}
          </Link>
        </nav>
        <div className="flex items-center gap-2 lg:hidden">
          <Link href={cta.href} className={`${ctaClass} px-4`}>
            {cta.label}
          </Link>
          <details className="sheet">
            <summary className="btn btn-ghost px-4" aria-label="Menu">
              Menu
            </summary>
            <div className="sheet-panel">
              <nav aria-label="Menu" className="flex flex-col">
                {[...MAIN, { href: "/door", label: "The door" }, ...QUIET, { href: "/go-live", label: "Going live" }].map((n) => (
                  <Link key={n.href} href={n.href} className="flex min-h-12 items-center border-b border-rule text-lg text-text no-underline">
                    {n.label}
                  </Link>
                ))}
              </nav>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
