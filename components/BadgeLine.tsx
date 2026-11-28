import { ExplorerLink } from "./Explorer";

type C = { id: string; evidence?: Record<string, unknown> };

/** "Badge … CCDExplorer ↗ · Registry <12802,0> CCDExplorer ↗" under a check result. */
export function BadgeLine({ checks, badge }: { checks: C[]; badge: string | null | undefined }) {
  const contract = checks.find((c) => c.id === "registry")?.evidence?.contract;
  if (!badge && typeof contract !== "string") return null;
  return (
    <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-xs text-text-2" data-testid="badge-line">
      {badge ? (
        <span>
          Badge {badge} <ExplorerLink value={badge} />
        </span>
      ) : null}
      {typeof contract === "string" ? (
        <span>
          · Registry {contract} <ExplorerLink value={contract} />
        </span>
      ) : null}
    </p>
  );
}
