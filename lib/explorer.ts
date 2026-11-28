/** Explorer links. CCDExplorer is the default (the Encode form asks for it), CCDScan shown beside it. */
const CCDEXPLORER = (typeof process !== "undefined" && process.env.NEXT_PUBLIC_EXPLORER_BASE) || "https://ccdexplorer.io/testnet";
const CCDSCAN = "https://testnet.ccdscan.io";

export function explorerTx(hash: string) {
  return {
    ccdexplorer: `${CCDEXPLORER}/transaction/${hash}`,
    ccdscan: `${CCDSCAN}/?dcount=1&dentity=transaction&dhash=${hash}`,
  };
}

export function explorerAccount(address: string) {
  return {
    ccdexplorer: `${CCDEXPLORER}/account/${address}`,
    ccdscan: `${CCDSCAN}/?dcount=1&dentity=account&daddress=${address}`,
  };
}

/** A smart contract instance, e.g. the CIS-8004 Agent Registry <12802,0>. */
export function explorerInstance(index: bigint | number | string, subindex: bigint | number | string = 0) {
  return `${CCDEXPLORER}/instance/${index}/${subindex}`;
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function base58Decode(s: string): Uint8Array | null {
  let n = 0n;
  for (const ch of s) {
    const v = B58.indexOf(ch);
    if (v < 0) return null;
    n = n * 58n + BigInt(v);
  }
  const bytes: number[] = [];
  while (n > 0n) {
    bytes.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  for (const ch of s) {
    if (ch !== "1") break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

function leb128(b: Uint8Array, at: number): [bigint, number] | null {
  let v = 0n;
  let shift = 0n;
  for (let i = at; i < b.length; i++) {
    v |= BigInt(b[i]! & 0x7f) << shift;
    shift += 7n;
    if ((b[i]! & 0x80) === 0) return [v, i + 1];
  }
  return null;
}

/**
 * A CIS-2 token address (a badge, e.g. JyP9YVUwEXJHHMVD1FZNJ) as contract + token id. Base58check: version byte 2,
 * LEB128 contract index and subindex, the token id bytes, then a 4-byte checksum (not verified here; display only).
 * Client-safe, so badge links don't pull the SDK into the browser.
 */
export function decodeBadge(badge: string): { index: bigint; subindex: bigint; tokenIdHex: string } | null {
  const short = badge.trim().replace(/^ccd:[0-9a-f]{32}\/cis-2:/, "");
  const b = base58Decode(short);
  if (!b || b.length < 7 || b[0] !== 2) return null;
  const body = b.subarray(1, b.length - 4);
  const i = leb128(body, 0);
  if (!i) return null;
  const s = leb128(body, i[1]);
  if (!s) return null;
  return { index: i[0], subindex: s[0], tokenIdHex: [...body.subarray(s[1])].map((x) => x.toString(16).padStart(2, "0")).join("") };
}

/** The badge's token page on CCDExplorer, or null if it isn't a token address. */
export function explorerBadge(badge: string): string | null {
  const d = decodeBadge(badge);
  return d ? `${CCDEXPLORER}/token/${d.index}/${d.subindex}/${d.tokenIdHex}` : null;
}

/** Concordium account addresses: 50 base58 characters starting with 2 to 4. */
export const ACCOUNT_RE = /^[2-4][1-9A-HJ-NP-Za-km-z]{49}$/;
export const TX_RE = /^[0-9a-f]{64}$/;
