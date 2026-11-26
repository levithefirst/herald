import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { receipts, type Receipt } from "@/lib/receipts";

export const metadata: Metadata = { title: "Receipts", description: "Every decision Herald made at the door, with explorer links and no personal data." };
export const dynamic = "force-dynamic";

export default async function Receipts() {
  const store = receipts();
  let rows: Receipt[] = [];
  let failed = false;
  try {
    rows = await store.list(100);
  } catch {
    failed = true;
  }
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-5xl px-4 pt-10">
        <h1 className="font-serif text-3xl font-semibold">Receipts</h1>
        <p className="mt-2 max-w-2xl text-text-2">
          Every time Herald lets an agent in or turns one away, it writes a receipt. No IP addresses, no owner accounts, nothing about the person. Newest first.
        </p>
        {!store.persisted ? (
          <p className="mt-4 rounded-md border border-warn px-3 py-2 text-sm text-warn">Not persisted: this deployment keeps receipts in memory, so they reset when the server restarts.</p>
        ) : null}
        {failed ? <p className="mt-4 text-no">The receipts store is unreachable right now.</p> : null}
        {rows.length === 0 && !failed ? <p className="mt-8 text-text-2">No receipts yet. Knock on the door first.</p> : null}
        {rows.length ? (
          <div className="mt-6 overflow-x-auto rounded-lg border border-divider bg-surface">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-divider text-text-2">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">When (UTC)</th>
                  <th scope="col" className="px-3 py-2 font-medium">Verdict</th>
                  <th scope="col" className="px-3 py-2 font-medium">Badge</th>
                  <th scope="col" className="px-3 py-2 font-medium">Why</th>
                  <th scope="col" className="px-3 py-2 font-medium">Identity Provider</th>
                  <th scope="col" className="px-3 py-2 font-medium">Payment</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-divider last:border-0 align-top">
                    <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{r.at.replace("T", " ").slice(0, 19)}</td>
                    <td className={`px-3 py-2 font-serif font-semibold ${r.verdict === "admitted" ? "text-ok" : "text-no"}`}>{r.verdict.toUpperCase()}</td>
                    <td className="px-3 py-2 font-mono text-xs break-all">{r.badge ?? "none"}</td>
                    <td className="px-3 py-2">{r.reasons.join(" ") || "All checks passed."}</td>
                    <td className="px-3 py-2">{r.idpName ?? ""}</td>
                    <td className="px-3 py-2">
                      {r.txHash && r.explorerUrl ? (
                        <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="font-mono text-xs">
                          {r.txHash.slice(0, 10)}…
                        </a>
                      ) : (
                        <span className="text-text-2">none</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
