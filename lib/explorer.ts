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
