import Link from "next/link";
import { ExplorerLink } from "./Explorer";
import { Mark } from "./Mark";

const LINKS: [string, string][] = [
  ["/door", "The door"],
  ["/#check", "Check a badge"],
  ["/receipts", "Receipts"],
  ["/agents", "Agents"],
  ["/register", "Register a badge"],
  ["/publish", "Publish"],
  ["/crawl", "Dispatch"],
  ["/go-live", "Going live"],
];

export function SiteFooter() {
  const badge = process.env.HERALD_BADGE;
  const repo = process.env.NEXT_PUBLIC_REPO_URL;
  return (
    <footer className="border-t border-text">
      <div className="wrap pt-16 pb-10 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-4">
              <Mark size={72} id="footer" className="shrink-0" />
              <span className="font-serif text-[clamp(3.5rem,12vw,8rem)] leading-none font-semibold tracking-[-0.02em]">Herald</span>
            </div>
            <p className="t-h3 mt-8 max-w-[28ch]">Herald checks the person behind the agent, never who they are.</p>
          </div>
          <nav aria-label="Footer" className="lg:col-span-5">
            <ul className="fls">
              {LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="fl">
                    {label}
                  </Link>
                </li>
              ))}
              {repo ? (
                <li>
                  <a href={repo} className="fl">
                    Source (MIT)
                  </a>
                </li>
              ) : null}
            </ul>
          </nav>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-start sm:justify-between">
          <p className="t-label text-text-muted">Concordium testnet. Built by levithefirst for the Concordium Trusted Agents Hackathon.</p>
          <div className="t-label text-text-muted sm:text-right">
            {badge ? (
              <>
                Herald&apos;s own badge <code className="font-mono break-all text-text normal-case">{badge}</code> <ExplorerLink value={badge} />{" "}
                <a href={`/api/check/${badge}`}>Verified by Concordium</a>
              </>
            ) : (
              <>Herald&apos;s own badge: registration pending</>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
