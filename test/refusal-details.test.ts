import { describe, expect, it } from "vitest";
import { displayReasons, NONCE_OVERLAP, OLD_NO_DETAIL, PAYMENT_INVALID, SETTLE_FAILED } from "@/lib/reasons";

const row = (reason: string, id: string, detail?: string) => ({ reasons: [reason], checks: [{ id, status: "fail", ...(detail ? { detail } : {}) }] });

describe("paid-path refusals say their own cause (r3(12))", () => {
  const cases: [string, string, string, string][] = [
    ["nonce overlap", "settle", `${SETTLE_FAILED} (preflight_nonce_mismatch)`, NONCE_OVERLAP],
    ["other nonce", "payer", `${PAYMENT_INVALID} (preflight_invalid_account_nonce)`, "The payment's account nonce didn't line up with the chain, so nothing was sent."],
    ["signature", "payer", `${PAYMENT_INVALID} (invalid_sender_signature)`, "The payment's signature didn't verify against the payer's keys on chain, so nothing was sent."],
    ["payee", "payer", `${PAYMENT_INVALID} (recipient_mismatch)`, "The payment was addressed to the wrong account, so nothing was sent."],
    ["amount", "payment", "The payment doesn't match what I asked for.", "The payment didn't match the quote (amount, asset or payee), so nothing was sent."],
    ["funds", "payer", `${PAYMENT_INVALID} (preflight_insufficient_funds)`, "The payer's wallet didn't have enough for the payment, so nothing was sent."],
    ["expiry", "payer", `${PAYMENT_INVALID} (transaction_expired)`, "The payment had expired before Herald could settle it, so nothing was sent."],
    ["sponsor", "payer", `${PAYMENT_INVALID} (sponsor_mismatch)`, "The payment's fee sponsor didn't match Herald's, so nothing was sent."],
    ["bad header", "payment", "PAYMENT-SIGNATURE header is not valid x402.", "The payment header wasn't a valid x402 Concordium payment, so nothing was sent."],
    ["facilitator error", "settle", `${SETTLE_FAILED} (some_new_code)`, "The payment was refused by the facilitator (some_new_code)."],
  ];
  for (const [name, id, detail, expected] of cases) {
    it(name, () => expect(displayReasons(row(PAYMENT_INVALID, id, detail))).toEqual([expected]));
  }

  it("an old row with no detail says so plainly", () => {
    expect(displayReasons(row(PAYMENT_INVALID, "payer"))).toEqual([OLD_NO_DETAIL]);
    expect(displayReasons({ reasons: [PAYMENT_INVALID], checks: [] })).toEqual(["The payment was refused before anything was sent (no detail was recorded for this older row)."]);
    expect(displayReasons(row(SETTLE_FAILED, "settle", `${SETTLE_FAILED} (error)`))).toEqual([OLD_NO_DETAIL]);
  });

  it("passing checks are ignored, so only the failing one speaks", () => {
    const r = { reasons: [PAYMENT_INVALID], checks: [{ id: "payment", status: "pass", detail: "Payment presented." }, { id: "payer", status: "fail", detail: `${PAYMENT_INVALID} (invalid_sender_signature)` }] };
    expect(displayReasons(r)[0]).toMatch(/signature/);
  });
});
