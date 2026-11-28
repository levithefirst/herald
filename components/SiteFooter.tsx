import { ExplorerLink } from "./Explorer";

export function SiteFooter() {
  const badge = process.env.HERALD_BADGE;
  const repo = process.env.NEXT_PUBLIC_REPO_URL;
  return (
    <footer className="mt-24 border-t border-divider">
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-8 sm:px-6">
        <p className="font-serif text-[clamp(3rem,13vw,9rem)] leading-[0.85] font-semibold tracking-[-0.02em] text-surface-2 select-none" aria-hidden="true">
          Herald
        </p>
        <div className="mt-8 flex flex-col gap-6 text-sm text-text-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md">
            <p>
              Built by <span className="text-text">levithefirst</span> for the Concordium Trusted Agents Hackathon. Testnet only.
            </p>
            <p className="mt-2">
              <a href="/go-live">Going live: the plan to mainnet</a>
            </p>
            {repo ? (
              <p className="mt-1">
                <a href={repo}>Source on GitHub</a> · MIT licence
              </p>
            ) : null}
          </div>
          <div className="sm:max-w-sm sm:text-right">
            {badge ? (
              <p>
                <span className="eyebrow">Herald&apos;s own badge</span>
                <br />
                <code className="font-mono text-text break-all">{badge}</code> <ExplorerLink value={badge} />
                <br />
                <a href={`/api/check/${badge}`}>Verified by Concordium</a>
              </p>
            ) : (
              <p>Herald&apos;s own badge: registration pending</p>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
