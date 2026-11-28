import { explorerTx } from "@/lib/explorer";
import { REVOKED_REASON } from "@/lib/reasons";

type C = { id: string; status?: string; detail?: string; evidence?: Record<string, unknown> };

/** True when the checks say the badge was revoked on chain (step 3 failed as Revoked). */
export function isRevoked(checks: C[] | undefined, reasons?: string[]): boolean {
  const a = checks?.find((c) => c.id === "active");
  return (a?.status === "fail" && (a.evidence?.status === "Revoked" || a.detail === REVOKED_REASON)) || !!reasons?.includes(REVOKED_REASON);
}

/** A clear red banner whenever a checked badge turns out to be revoked, with the revoke tx when the registry gives it. */
export function RevokedBanner({ checks, reasons }: { checks?: C[]; reasons?: string[] }) {
  if (!isRevoked(checks, reasons)) return null;
  const ev = checks?.find((c) => c.id === "active")?.evidence ?? {};
  const tx = typeof ev.revokeTx === "string" ? ev.revokeTx : null;
  const token = ev.tokenId !== undefined ? String(ev.tokenId) : null;
  return (
    <div role="alert" data-testid="revoked-banner" className="mt-3 rounded-md border-2 border-seal bg-seal px-4 py-3 text-on-seal">
      <p className="font-serif text-2xl font-semibold tracking-wide">BADGE REVOKED</p>
      <p className="mt-1 text-sm">
        Its owner revoked this agent on chain{token ? ` (token ${token})` : ""}, so Herald refuses it at step 3, before any payment.
        {tx ? (
          <>
            {" "}
            Revoked in tx{" "}
            <a href={explorerTx(tx).ccdexplorer} target="_blank" rel="noreferrer" className="font-mono text-on-seal underline">
              {tx.slice(0, 10)}…
            </a>{" "}
            (CCDExplorer).
          </>
        ) : null}
      </p>
    </div>
  );
}
