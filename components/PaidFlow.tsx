import { FEE, FEE_CCD_SHORT, FEE_EUR } from "@/lib/fee";

/**
 * Where the 7 CCD of a paid run went, drawn as a flow: the price, the publisher's payTo, the sponsor account and the
 * network fee. The fee is the measured one from lib/fee.ts (the single source for every fee number on the site and in
 * the README). Herald keeps nothing.
 */
export function PaidFlow({ href }: { href: string | null }) {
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
          <span className="flow-amt tnum">{FEE_CCD_SHORT} CCD</span>
        </div>
        <div className="flow-node">
          <span className="t-label text-text-muted">To</span>
          <span>The network</span>
          <span className="flow-sub">so the agent pays 0 CCD in fees</span>
          <span className="flow-sub tnum" data-testid="fee-euro">€{FEE_EUR}, {FEE.energy} energy, measured</span>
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
