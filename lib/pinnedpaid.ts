import type { Receipt } from "./receipts";

/**
 * The real paid admission the Badged replay falls back to on a deployment with no stored run yet (a fresh clone, a
 * preview). It is a copy of receipt e3858eba, exactly as the live door stored it on 28 Nov 2026 07:52 UTC: all eleven
 * steps, with its own settlement, the 7 CCD payment f37c09e9... that CCDExplorer shows as a sponsored transfer.
 * Nothing in it is made up; it is the row the live door wrote.
 */
export const PINNED_PAID_RUN: Receipt = {
  "id": "e3858eba-e2be-4031-8111-dc678606e6f7",
  "at": "2026-11-28T07:52:40.437Z",
  "badge": "JyP9YVUwEXJHHMVD1FZNJ",
  "verdict": "admitted",
  "reasons": [
    "Paid 7 CCD · fee Herald sponsored 5.08 CCD · net to publisher 7 CCD, net cost to Herald 5.08 CCD"
  ],
  "checks": [
    {
      "id": "badge",
      "step": 1,
      "label": "Badge present",
      "status": "pass",
      "evidence": {
        "badge": "JyP9YVUwEXJHHMVD1FZNJ",
        "source": "X-Agent-Badge header"
      }
    },
    {
      "id": "registry",
      "step": 2,
      "label": "Trusted registry",
      "status": "pass",
      "evidence": {
        "chain": "ccd:4221332d34e1694168c2a0c0b3fd0f27",
        "contract": "<12802,0>"
      }
    },
    {
      "id": "active",
      "step": 3,
      "label": "Registered and active",
      "status": "pass",
      "evidence": {
        "status": "Active",
        "tokenId": "1524"
      }
    },
    {
      "id": "card",
      "step": 4,
      "label": "Card untouched",
      "status": "pass",
      "evidence": {
        "agentUri": "https://useherald.vercel.app/cards/visitor-badged-v3.json",
        "heraldHash": "cbec01d154fdb8223fc30847853bcffa7f14d3b51b03d86911ed3e43b0d8d967",
        "onChainHash": "cbec01d154fdb8223fc30847853bcffa7f14d3b51b03d86911ed3e43b0d8d967",
        "registryHash": "cbec01d154fdb8223fc30847853bcffa7f14d3b51b03d86911ed3e43b0d8d967"
      }
    },
    {
      "id": "wellformed",
      "step": 5,
      "label": "Badge well-formed",
      "status": "pass",
      "evidence": {
        "warnings": 0,
        "badge_valid": true
      }
    },
    {
      "id": "linked",
      "step": 6,
      "label": "Linked key",
      "detail": "Not linked to a key elsewhere. Linking is optional; badge JyP9Yc3ppgHrG6uzTNRAd shows one linked to an Ethereum key (CIS-8).",
      "status": "pass",
      "evidence": {
        "linked": false
      }
    },
    {
      "id": "person",
      "step": 7,
      "label": "A person stands behind it",
      "detail": "Owner proved 18+ with Concordium ID (zero-knowledge, birthday not shown). Proved once with Concordium ID, valid 30 days, re-checked against the chain on every paid visit. Identity Provider: Concordium testnet IP.",
      "status": "pass",
      "evidence": {
        "proof": "dob<=20081126",
        "anchor": null,
        "anchorTx": "https://ccdexplorer.io/testnet/transaction/f8d0a6243b39fe6afb33f01dcd89e7261e9cc5c8db056bce19e7f6fececc2888",
        "blockHash": "302671e7445244dfa9f86444ab72c911a36709454631f7c485295a8f1aa4bc7c",
        "reverified": true,
        "verifiedAt": "2026-11-26T19:41:36.583Z",
        "attestation": "/api/id/attestation/JyP9YVUwEXJHHMVD1FZNJ",
        "identityProvider": "Concordium testnet IP"
      }
    },
    {
      "id": "payment",
      "step": 8,
      "label": "Payment required",
      "detail": "Payment presented.",
      "status": "pass",
      "evidence": {
        "asset": "CCD",
        "amountMicroCcd": "7000000"
      }
    },
    {
      "id": "payer",
      "step": 9,
      "label": "Payer is the badge holder",
      "detail": "Signed by the badge's agentWallet.",
      "status": "pass",
      "evidence": {
        "checkedAgainst": "agentWallet",
        "payerMatchesAgentWallet": true
      }
    },
    {
      "id": "settle",
      "step": 10,
      "label": "Settled on chain",
      "detail": "Finalized. Fee paid by Herald's sponsor, 0 CCD by you.",
      "status": "pass",
      "evidence": {
        "txHash": "f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9",
        "ccdscan": "https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9",
        "sponsor": "3Psi9vUQEJPes397w7Hr5ap7Tzy4VoyvXpNPRphQRVXUcUdN5X",
        "ccdexplorer": "https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9",
        "senderFeeMicroCcd": "0",
        "sponsorFeeMicroCcd": "5079346"
      }
    },
    {
      "id": "admitted",
      "step": 11,
      "label": "Admitted",
      "status": "pass"
    }
  ],
  "txHash": "f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9",
  "explorerUrl": "https://ccdexplorer.io/testnet/transaction/f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9",
  "idpName": "Concordium testnet IP",
  "resource": "crawl:payer-binding",
  "source": "demo:badged",
  "schemaVersion": 2
} as Receipt;
