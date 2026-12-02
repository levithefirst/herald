/**
 * /prove: is the account connected in the wallet the badge's owner? Client-safe (no SDK, no server imports).
 * This is only a courtesy check so the visitor isn't sent into a wallet popup that cannot succeed. It never replaces
 * the real check: Herald still verifies on the server that the proof's credential sits on the owner account.
 */
export type OwnerCheck = "match" | "mismatch" | "unknown";

/** What connect() (one account, or nothing) and requestAccounts() (a list) and getMostRecentlySelectedAccount() return, as one list. */
export function connectedAccounts(...results: unknown[]): string[] {
  const out: string[] = [];
  for (const r of results) {
    const list = Array.isArray(r) ? r : [r];
    for (const a of list) if (typeof a === "string" && a.trim() && !out.includes(a.trim())) out.push(a.trim());
  }
  return out;
}

/** "match" if the owner is among the connected accounts, "mismatch" if there are connected accounts and none is the owner. */
export function checkOwner(connected: string[], owner: string | null | undefined): OwnerCheck {
  if (!owner || connected.length === 0) return "unknown";
  return connected.includes(owner) ? "match" : "mismatch";
}

export function shortAccount(a: string): string {
  return a.length > 16 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a;
}

/** The plain sentence shown when the wallet's account is not the badge's owner. */
export function mismatchMessage(owner: string, connected: string[]): string {
  const who = connected.length === 1 ? `the wallet is connected to ${shortAccount(connected[0]!)}` : `the wallet is connected to ${connected.map(shortAccount).join(", ")}`;
  return `This badge belongs to account ${shortAccount(owner)}, but ${who}. Only the owner account can prove it, so I didn't open the proof request.`;
}
