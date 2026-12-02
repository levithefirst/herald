/** Shapes shared by the /register server routes and the browser flow. Client-safe: no imports. */

/** Everything the wallet's sendTransaction needs for one registry update. */
export interface WalletTx {
  contract: { index: number; subindex: number };
  receiveName: string;
  maxEnergy: number;
  /** The parameters as JSON; the wallet serializes them with `schema`. */
  parameters: unknown;
  /** The registry module schema, base64. */
  schema: string;
  schemaVersion?: number;
}

export type Step = { step: "register" | "pin"; badge: string | null; card: { url: string; sha256: string; name: string }; tx: WalletTx };
export type Status = { stage: "none" } | { stage: "registered"; tokenId: string; badge: string } | { stage: "ready"; tokenId: string; badge: string };
export type Finish = Step | { stage: "ready"; badge: string; tokenId: string };

export const DEFAULT_AGENT_NAME = "My Herald agent";
