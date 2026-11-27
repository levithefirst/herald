export function SiteFooter() {
  const badge = process.env.HERALD_BADGE;
  const repo = process.env.NEXT_PUBLIC_REPO_URL;
  return (
    <footer className="mt-24 border-t border-divider">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-sm text-text-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p>
            Built by <span className="text-text">levithefirst</span> for the Concordium Trusted Agents Hackathon. Testnet only.
          </p>
          <p className="mt-1">
            <a href="/go-live">Going live: the plan to mainnet</a>
          </p>
          {repo ? (
            <p className="mt-1">
              <a href={repo}>Source on GitHub</a> · MIT licence
            </p>
          ) : null}
        </div>
        <div className="sm:text-right">
          {badge ? (
            <p>
              Herald&apos;s own badge: <code className="font-mono text-text break-all">{badge}</code>
              <br />
              <a href={`/api/check/${badge}`}>Verified by Concordium</a>
            </p>
          ) : (
            <p>Herald&apos;s own badge: registration pending</p>
          )}
        </div>
      </div>
    </footer>
  );
}
