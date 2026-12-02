/**
 * Public example badges (testnet, on chain). The agent-llm badge's owner linked an Ethereum key with CIS-8
 * (0x45108612…03fB, registry <12801,0>, tx 7eb9b662…), so it's the one to show the Linked-key step.
 */
export const CIS8_EXAMPLE_BADGE = "JyP9Yc3ppgHrG6uzTNRAd";
export const CIS8_EXAMPLE_LABEL = "See a badge with a linked Ethereum key (CIS-8)";

/** The x402 protocol docs (checked 28 Nov 2026): the HTTP 402 flow and the exact scheme Herald uses. */
export const X402_SPEC_URL = "https://docs.x402.org/core-concepts/http-402";
export const X402_EXACT_URL = "https://docs.x402.org/schemes/exact";

/** The demo Badged visitor's badge (testnet, on chain): the one Herald's own pages use as "a badge that works". */
export function demoBadge(env: Record<string, string | undefined> = process.env): string {
  return env.VISITOR_BADGED_BADGE || "JyP9YVUwEXJHHMVD1FZNJ";
}
