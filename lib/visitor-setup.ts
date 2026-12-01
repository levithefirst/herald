import { loadWallet } from "./wallet";
import type { VisitorSetup } from "./visitor";

/** Reads demo visitor badges (public) and wallet exports (secret, by env var name only). */
export function visitorSetupFromEnv(): VisitorSetup {
  const safe = (n: Parameters<typeof loadWallet>[0]) => {
    try {
      return loadWallet(n);
    } catch {
      return undefined;
    }
  };
  return {
    badges: { badged: process.env.VISITOR_BADGED_BADGE || undefined, revoked: process.env.VISITOR_REVOKED_BADGE || undefined },
    wallets: { badged: safe("VISITOR_BADGED"), revoked: safe("VISITOR_REVOKED"), stranger: safe("VISITOR_STRANGER") },
  };
}
