/**
 * The door. Steps 1 to 6 (free badge check) -> 7 x402 402 -> 8 payer binding -> 9 settle -> 10 admitted.
 * Used by GET /api/door/[resource] and, in-process with a streaming callback, by the /door demo runner.
 */
import { createHash } from "node:crypto";
import type { x402ResourceServer } from "@x402/core/server";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from "@x402/core/http";
import { REASONS, runFreeChecks, STEP_LABELS, stepOf, type BadgeDeps, type Check, type FreeVerdict } from "./badge";
import { newReceipt, type Receipt } from "./receipts";
import { explorerTx } from "./explorer";
import { bindingError, NETWORK, payloadSender, type DoorPaymentContext } from "./x402";

export interface DoorRequest {
  resource: string;
  url: string;
  headers: Record<string, string | undefined>;
  source: string;
  /** Per-route terms (from @herald/door options). Falls back to the deps' defaults. */
  terms?: { payTo?: string; priceMicroCcd?: string; description?: string; produce?: () => Promise<unknown> };
}

export interface DoorResponse {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  receipt: Receipt | null;
}

export interface SettleFacts {
  senderCostMicroCcd: string | null;
  sponsor: string | null;
  sponsorCostMicroCcd: string | null;
}

export interface DoorDeps {
  badge: BadgeDeps;
  resourceServer: () => Promise<x402ResourceServer | null>;
  resources: Record<string, { description: string; produce: () => Promise<unknown> }>;
  payTo: string | undefined;
  priceMicroCcd: string;
  record: (r: Receipt, owner: string | null) => Promise<boolean>;
  /** Reads the finalized summary to prove who paid the fee. Optional; null when the chain can't be read. */
  settleFacts?: (txHash: string) => Promise<SettleFacts | null>;
}

// A PAYMENT-SIGNATURE is single use. Concordium nonces already stop a replay on chain;
// this stops Herald from even trying to verify/settle the same signed payment twice.
const seenPayments = new Map<string, number>();
function firstUse(header: string): boolean {
  const now = Date.now();
  for (const [k, t] of seenPayments) if (now - t > 15 * 60_000) seenPayments.delete(k);
  const k = createHash("sha256").update(header).digest("hex");
  if (seenPayments.has(k)) return false;
  seenPayments.set(k, now);
  return true;
}
export function resetSeenPayments() {
  seenPayments.clear();
}

export async function knock(req: DoorRequest, deps: DoorDeps, onCheck?: (c: Check) => void | Promise<void>): Promise<DoorResponse> {
  const known = deps.resources[req.resource];
  const resource = req.terms?.produce ? { description: req.terms.description ?? req.resource, produce: req.terms.produce } : known;
  const payTo = req.terms?.payTo ?? deps.payTo;
  const priceMicroCcd = req.terms?.priceMicroCcd ?? deps.priceMicroCcd;
  if (!resource) return { status: 404, headers: {}, body: { error: "no_such_resource", resources: Object.keys(deps.resources) }, receipt: null };

  const v = await runFreeChecks({ badge: req.headers["x-agent-badge"], cardUrl: req.headers["x-agent-card"] }, deps.badge, onCheck);
  const checks = v.checks;
  const add = async (c: Omit<Check, "label">) => {
    const full = { label: STEP_LABELS[c.id], ...c, step: stepOf(c.id) } as Check;
    checks.push(full);
    if (onCheck) await onCheck(full);
  };
  const refuse = async (reason: string, extra: Partial<Receipt> = {}) => {
    v.reasons.push(reason);
    const receipt = newReceipt({ badge: v.badge, verdict: "refused", reasons: v.reasons, checks, txHash: null, explorerUrl: null, idpName: v.idpName, resource: req.resource, source: req.source, ...extra });
    await deps.record(receipt, v.ownerAccount);
    return {
      status: 403,
      headers: { "cache-control": "no-store" },
      body: { verdict: "refused", reasons: v.reasons, checks, receiptId: receipt.id, badge: v.badge, idpName: v.idpName, costToYou: "0 CCD" },
      receipt,
    };
  };

  if (!v.passed) {
    const receipt = newReceipt({ badge: v.badge, verdict: "refused", reasons: v.reasons, checks, txHash: null, explorerUrl: null, idpName: v.idpName, resource: req.resource, source: req.source });
    await deps.record(receipt, v.ownerAccount);
    return {
      status: 403,
      headers: { "cache-control": "no-store" },
      body: { verdict: "refused", reasons: v.reasons, checks, receiptId: receipt.id, badge: v.badge, idpName: v.idpName, costToYou: "0 CCD" },
      receipt,
    };
  }

  // The paid door needs the person check to PASS. A "skip" (chain unreachable) is fine for the free
  // check's report, but nobody is asked to pay, let alone admitted, without it.
  const person = checks.find((c) => c.id === "person");
  if (person?.status !== "pass") {
    return refuse(REASONS.personUnconfirmed);
  }

  // 7. Payment required
  const rs = await deps.resourceServer().catch(() => null);
  if (!rs || !payTo) {
    await add({ step: 7, id: "payment", status: "fail", detail: "Herald's payment desk isn't configured yet." });
    return {
      status: 503,
      headers: { "cache-control": "no-store", "retry-after": "60" },
      body: { verdict: "unavailable", reasons: ["Herald's payment desk isn't configured yet."], checks, badge: v.badge, idpName: v.idpName },
      receipt: null,
    };
  }
  const ctx: DoorPaymentContext = { expectedPayer: v.expectedPayer!, expectedPayerSource: v.expectedPayerSource! };
  const requirements = await rs.buildPaymentRequirements({
    scheme: "exact",
    network: NETWORK,
    payTo,
    price: { amount: priceMicroCcd, asset: "CCD" },
    maxTimeoutSeconds: 300,
  });
  const resourceInfo = { url: req.url, description: resource.description, mimeType: "application/json", serviceName: "Herald" };
  const header = req.headers["payment-signature"] ?? req.headers["x-payment"];

  if (!header) {
    const paymentRequired = await rs.createPaymentRequiredResponse(requirements, resourceInfo);
    const feePayer = requirements[0]?.extra?.feePayer;
    await add({
      step: 7,
      id: "payment",
      status: "pass",
      detail: `402: pay ${Number(priceMicroCcd) / 1e6} CCD. The fee is sponsored by Herald.`,
      evidence: { amountMicroCcd: priceMicroCcd, payTo, asset: "CCD", network: NETWORK, feePayer: typeof feePayer === "string" ? feePayer : null },
    });
    return {
      status: 402,
      headers: { "cache-control": "no-store", "PAYMENT-REQUIRED": encodePaymentRequiredHeader(paymentRequired) },
      body: { verdict: "payment_required", checks, badge: v.badge, idpName: v.idpName, x402: paymentRequired },
      receipt: null,
    };
  }

  let payload: PaymentPayload;
  try {
    payload = decodePaymentSignatureHeader(header);
  } catch {
    await add({ step: 7, id: "payment", status: "fail", detail: "PAYMENT-SIGNATURE header is not valid x402." });
    return refuse(REASONS.paymentInvalid);
  }
  const match: PaymentRequirements | undefined = rs.findMatchingRequirements(requirements, payload);
  if (!match) {
    await add({ step: 7, id: "payment", status: "fail", detail: "The payment doesn't match what I asked for." });
    return refuse(REASONS.paymentInvalid);
  }
  await add({ step: 7, id: "payment", status: "pass", detail: "Payment presented.", evidence: { amountMicroCcd: match.amount, asset: match.asset } });
  if (!firstUse(header)) {
    await add({ step: 8, id: "payer", status: "fail", detail: "This signed payment was already used." });
    return refuse(REASONS.paymentInvalid);
  }

  // 8. Payer is the badge holder. Facilitator verify authenticates the sender's signature against its
  //    on-chain keys; then the verified payer must be the agentWallet (fallback owner).
  const claimed = payloadSender(payload);
  if (bindingError(claimed, ctx)) {
    await add({ step: 8, id: "payer", status: "fail", detail: REASONS.borrowed, evidence: { payerMatchesAgentWallet: false, checkedAgainst: ctx.expectedPayerSource } });
    return refuse(REASONS.borrowed);
  }
  const vr = await rs.verifyPayment(payload, match, {}, ctx);
  if (!vr.isValid) {
    const borrowed = vr.invalidReason === "payer_not_agent_wallet";
    await add({ step: 8, id: "payer", status: "fail", detail: borrowed ? REASONS.borrowed : `${REASONS.paymentInvalid} (${vr.invalidReason})` });
    return refuse(borrowed ? REASONS.borrowed : REASONS.paymentInvalid);
  }
  if (bindingError(vr.payer, ctx)) {
    await add({ step: 8, id: "payer", status: "fail", detail: REASONS.borrowed, evidence: { payerMatchesAgentWallet: false, checkedAgainst: ctx.expectedPayerSource } });
    return refuse(REASONS.borrowed);
  }
  await add({ step: 8, id: "payer", status: "pass", detail: `Signed by the badge's ${ctx.expectedPayerSource === "agentWallet" ? "agentWallet" : "owner account"}.`, evidence: { payerMatchesAgentWallet: true, checkedAgainst: ctx.expectedPayerSource } });

  // 9. Settle: the sponsor co-signs, submits, waits for finalization.
  let settled;
  try {
    settled = await rs.settlePayment(payload, match, {}, ctx);
  } catch (e) {
    const reason = (e as { response?: { errorReason?: string } })?.response?.errorReason;
    const borrowed = reason === "payer_not_agent_wallet";
    await add({ step: 9, id: "settle", status: "fail", detail: borrowed ? REASONS.borrowed : `${REASONS.settleFailed} (${reason ?? "error"})` });
    return refuse(borrowed ? REASONS.borrowed : REASONS.settleFailed);
  }
  if (!settled.success || !settled.transaction) {
    await add({ step: 9, id: "settle", status: "fail", detail: `${REASONS.settleFailed} (${settled.errorReason ?? "unknown"})`, evidence: { txHash: settled.transaction || null } });
    return refuse(REASONS.settleFailed, { txHash: settled.transaction || null });
  }
  const links = explorerTx(settled.transaction);
  const facts = deps.settleFacts ? await deps.settleFacts(settled.transaction).catch(() => null) : null;
  await add({
    step: 9,
    id: "settle",
    status: "pass",
    detail: facts?.senderCostMicroCcd === "0" ? "Finalized. Fee paid by Herald's sponsor, 0 CCD by you." : "Finalized. Fee sponsored by Herald.",
    evidence: {
      txHash: settled.transaction,
      ccdexplorer: links.ccdexplorer,
      ccdscan: links.ccdscan,
      senderFeeMicroCcd: facts?.senderCostMicroCcd ?? null,
      sponsor: facts?.sponsor ?? null,
      sponsorFeeMicroCcd: facts?.sponsorCostMicroCcd ?? null,
    },
  });

  // 10. Admitted
  const data = await resource.produce();
  await add({ step: 10, id: "admitted", status: "pass" });
  const receipt = newReceipt({ badge: v.badge, verdict: "admitted", reasons: [], checks, txHash: settled.transaction, explorerUrl: links.ccdexplorer, idpName: v.idpName, resource: req.resource, source: req.source });
  await deps.record(receipt, v.ownerAccount);
  return {
    status: 200,
    headers: { "cache-control": "no-store", "PAYMENT-RESPONSE": encodePaymentResponseHeader(settled) },
    body: {
      verdict: "admitted",
      resource: req.resource,
      data,
      receipt: {
        id: receipt.id,
        badge: v.badge,
        txHash: settled.transaction,
        explorer: links,
        idpName: v.idpName,
        feePaidByYou: facts?.senderCostMicroCcd != null ? `${Number(facts.senderCostMicroCcd) / 1e6} CCD` : "0 CCD (sponsored)",
        whoStandsBehind: v.idpName ? `A person verified by ${v.idpName}. Herald never learns who.` : "A person verified by a Concordium Identity Provider. Herald never learns who.",
      },
      checks,
    },
    receipt,
  };
}

export type { FreeVerdict };
