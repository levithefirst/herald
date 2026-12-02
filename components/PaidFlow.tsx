/**
 * Where the 7 CCD of the last paid run went, drawn as a flow. Values are the run's own: the price, the publisher's
 * payTo, the sponsor account and the fee it paid. Herald keeps nothing.
 */
export function PaidFlow({ feeCcd, href }: { feeCcd: number; href: string | null }) {
  return (
    <div className="flow" data-testid="paid-flow">
      <div className="flow-row">
        <div className="flow-node">
          <span className="t-label text-text-muted">From</span>
          <span>The agent&apos;s wallet</span>
          <span className="flow-sub">the one its owner registered</span>
        </div>
        <div className="flow-wire" aria-hidden="true">
          <span className="flow-amt tnum">7 CCD</span>
        </div>
        <div className="flow-node">
          <span className="t-label text-text-muted">To</span>
          <span>The publisher</span>
          <span className="flow-sub font-mono">4dGmvZdx…dtK17sgy6</span>
        </div>
      </div>
      <div className="flow-row">
        <div className="flow-node">
          <span className="t-label text-text-muted">Fee from</span>
          <span>Herald&apos;s sponsor</span>
          <span className="flow-sub font-mono">3Psi9vUQ…XUcUdN5X</span>
        </div>
        <div className="flow-wire is-fee" aria-hidden="true">
          <span className="flow-amt tnum">{feeCcd.toFixed(2)} CCD</span>
        </div>
        <div className="flow-node">
          <span className="t-label text-text-muted">To</span>
          <span>The network</span>
          <span className="flow-sub">so the agent pays 0 CCD in fees</span>
        </div>
      </div>
      <div className="flow-foot">
        <p>
          <span className="font-serif text-[2.75rem] leading-none font-semibold tnum">0</span>
          <span className="t-label ml-3 text-text-muted">CCD kept by Herald</span>
        </p>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="t-label">
            See it on CCDExplorer ↗
          </a>
        ) : null}
      </div>
    </div>
  );
}
