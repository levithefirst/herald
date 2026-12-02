import { explorerFor, explorerForEvidence } from "@/lib/explorer";

/**
 * A small "CCDExplorer ↗" link for a tx hash, account, contract or badge. Renders nothing for other values.
 * Pass `field` (a check evidence key) when the value comes from a check's evidence: then a 64-hex value is linked only
 * if the key says it is a transaction or a block, and a card hash gets no link.
 */
export function ExplorerLink({ value, field, className = "" }: { value: string | null | undefined; field?: string; className?: string }) {
  const x = value ? (field ? explorerForEvidence(field, value) : explorerFor(value)) : null;
  if (!x) return null;
  return (
    <a href={x.url} target="_blank" rel="noreferrer" className={`xlink ${className}`} title={`View this ${x.kind} on CCDExplorer (${x.network})`} data-explorer={x.kind}>
      CCDExplorer ↗
    </a>
  );
}

/** A chain value in mono, shortened if asked, with its explorer link beside it. */
export function Chain({ value, short = false, className = "" }: { value: string; short?: boolean; className?: string }) {
  const shown = short && value.length > 20 ? `${value.slice(0, 10)}…${value.slice(-4)}` : value;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-1.5 ${className}`}>
      <code className="font-mono break-all">{shown}</code>
      <ExplorerLink value={value} />
    </span>
  );
}
