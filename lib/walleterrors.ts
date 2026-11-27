/**
 * Plain messages for what the Concordium Browser Wallet can answer on /prove. Client-safe, no wallet import.
 */
export type WalletProblem = "locked" | "rejected" | "no_identity" | "other";

export function walletProblem(e: unknown): WalletProblem {
  const m = (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e ?? "")).toLowerCase();
  if (/locked|unlock/.test(m)) return "locked";
  if (/reject|denied|declin|cancel|closed by user/.test(m)) return "rejected";
  if (/no (matching )?(credential|identit|account)|not allowlisted|no account/.test(m)) return "no_identity";
  return "other";
}

export const WALLET_MESSAGES: Record<Exclude<WalletProblem, "other">, string> = {
  locked: "The wallet is locked. Unlock it, then press the button again.",
  rejected: "You declined the request in the wallet, so nothing was shared and nothing was stored.",
  no_identity: "The wallet has no testnet identity that can prove this. Add a testnet identity in the wallet, then try again.",
};

/** The line /prove shows for a wallet error. Unknown errors keep their own text (it's the wallet's, not a secret). */
export function walletErrorMessage(e: unknown): string {
  const k = walletProblem(e);
  return k === "other" ? (e instanceof Error ? e.message : "The wallet couldn't make the proof. Try again.") : WALLET_MESSAGES[k];
}
