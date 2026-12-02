/**
 * The door. Steps 1 to 6 (free badge check) -> 7 x402 402 -> 8 payer binding -> 9 settle -> 10 admitted.
 * Used by GET /api/door/[resource] and, in-process with a streaming callback, by the /door demo runner.
 */
import { isNonceOverlap } from "./reasons";
import { createHash } from "node:crypto";
import type { x402ResourceServer } from "@x402/core/server";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from "@x402/core/http";
import { REASONS, runFreeChecks, STEP_LABELS, stepOf, type BadgeDeps, type Check, type FreeVerdict } from "./badge";
import { newReceipt, type Receipt } from "./receipts";
import { explorerTx } from "./explorer";
import { bindingError, NETWORK, payloadSender, type DoorPaymentContext } from "./x402";
import { issuePass, passScope, PASS_MESSAGES, verifyPass, type PassClaims, type PassStore } from "./pass";
import { paidLine, spreadLine } from "./pricing";

const ctx0 = (v: { expectedPayerSource: string | null }) => v.expectedPayerSource ?? "owner";

export interface DoorRequest {
  resource: string;
  url: string;
  headers: Record<string, string | undefined>;
  source: string;
  /** Per-route terms (from @herald/door options). Falls back to the deps' defaults. */
  terms?: { payTo?: string; priceMicroCcd?: string; priceAsset?: string; description?: string; produce?: () => Promise<unknown> };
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
  /** Price in atomic units of `priceAsset` (microCCD for CCD). */
  priceMicroCcd: string;
  priceAsset?: string;
  /** Pricing guard: when not ok, the paid door refuses to ask for money (price below the fee floor). */
  priceGuard?: { ok: boolean; error?: string };
  /** Pay-once pass. Without a secret, no passes are issued and every request pays. */
  pass?: { secret: string | null; store: PassStore; minutes: number; maxUses: number };
  record: (r: Receipt, owner: string | null) => Promise<boolean>;
  /** Badge-less refusals are counted, never written as receipt rows (so floods can't fill the log). */
  countBadgeless?: (scope: string) => Promise<void>;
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
  const asset = req.terms?.priceAsset ?? deps.priceAsset ?? "CCD";
  const priceText = asset === "CCD" ? `${Number(priceMicroCcd) / 1e6} CCD` : `${Number(priceMicroCcd) / 1e6} ${asset}`;
  const scope = passScope(req.resource);
  if (!resource) return { status: 404, headers: {}, body: { error: "no_such_resource", resources: Object.keys(deps.resources) }, receipt: null };

  const v = await runFreeChecks({ badge: req.headers["x-agent-badge"], cardUrl: req.headers["x-agent-card"] }, deps.badge, onCheck);
  const checks = v.checks;
  // Badged refusals and every admission are receipts. Badge-less refusals are only counted, unless they come from
  // the demo runner (one row per demo visitor keeps its REPLAY working).
  const writeOrCount = async (receipt: Receipt): Promise<string | null> => {
    if (!v.badge && !req.source.startsWith("demo:") && deps.countBadgeless) {
      await deps.countBadgeless(passScope(req.resource)).catch((e) => console.warn(`[door] badge-less count failed: ${e instanceof Error ? e.message.slice(0, 120) : "unknown"}`));
      return null;
    }
    await deps.record(receipt, v.ownerAccount);
    return receipt.id;
  };
  const add = async (c: Omit<Check, "label">) => {
    const full = { label: STEP_LABELS[c.id], ...c, step: stepOf(c.id) } as Check;
    checks.push(full);
    if (onCheck) await onCheck(full);
  };
  const refuse = async (reason: string, extra: Partial<Receipt> = {}) => {
    v.reasons.push(reason);
    const receipt = newReceipt({ badge: v.badge, verdict: "refused", reasons: v.reasons, checks, txHash: null, explorerUrl: null, idpName: v.idpName, resource: req.resource, source: req.source, ...extra });
    const receiptId = await writeOrCount(receipt);
    return {
      status: 403,
      headers: { "cache-control": "no-store" },
      body: { verdict: "refused", reasons: v.reasons, checks, receiptId, badge: v.badge, idpName: v.idpName, costToYou: "0 CCD" },
      receipt,
    };
  };

  if (!v.passed) {
    const receipt = newReceipt({ badge: v.badge, verdict: "refused", reasons: v.reasons, checks, txHash: null, explorerUrl: null, idpName: v.idpName, resource: req.resource, source: req.source });
    const receiptId = await writeOrCount(receipt);
    return {
      status: 403,
      headers: { "cache-control": "no-store" },
      body: { verdict: "refused", reasons: v.reasons, checks, receiptId, badge: v.badge, idpName: v.idpName, costToYou: "0 CCD" },
      receipt,
    };
  }

  // The paid door needs the person check to PASS. A "skip" (chain unreachable) is fine for the free
  // check's report, but nobody is asked to pay, let alone admitted, without it.
  // Fail closed: before any 402, any settle and any pass reuse, the proof must have re-verified against the chain.
  const person = checks.find((c) => c.id === "person");
  if (person?.status !== "pass" || v.proof?.reverified !== true) {
    return refuse(v.proof && v.proof.reverified !== true ? REASONS.reverifyDown : REASONS.personUnconfirmed);
  }

  // Pass reuse: one payment bought a pass. Steps 1 to 7 just ran again (cached 60 s), so a revoked badge kills it.
  const passToken = req.headers["x-herald-pass"];
  if (passToken && deps.pass?.secret) {
    const pc = verifyPass(passToken, deps.pass.secret, { scope, badge: v.badge });
    const why = !pc.ok ? pc.why : pc.claims.wallet !== v.expectedPayer ? "wallet_changed" : null;
    if (why) {
      await add({ step: 8, id: "payment", status: "fail", detail: PASS_MESSAGES[why]!, evidence: { pass: "rejected", why } });
      return refuse(PASS_MESSAGES[why]!);
    }
    const claims = (pc as { claims: PassClaims }).claims;
    const left = await deps.pass.store.use(claims).catch(() => -2);
    if (left === -1 || left === -2) {
      const msg = left === -1 ? PASS_MESSAGES.used_up! : "I couldn't check the pass's remaining uses, so it doesn't count this time.";
      await add({ step: 8, id: "payment", status: "fail", detail: msg, evidence: { pass: "rejected" } });
      return refuse(msg);
    }
    const bought = explorerTx(claims.tx);
    await add({ step: 8, id: "payment", status: "pass", detail: "Pass reused, no new payment.", evidence: { pass: "reused", usesLeft: left, expiresAt: new Date(claims.exp).toISOString(), boughtIn: claims.tx, ccdexplorer: bought.ccdexplorer } });
    await add({ step: 9, id: "payer", status: "pass", detail: "The pass is bound to this badge and its agentWallet.", evidence: { checkedAgainst: ctx0(v) } });
    await add({ step: 10, id: "settle", status: "skip", detail: "No new transaction: the pass was paid for already." });
    const data = await resource.produce();
    await add({ step: 11, id: "admitted", status: "pass" });
    const receipt = newReceipt({ badge: v.badge, verdict: "admitted", reasons: ["Pass reused (no new payment)."], checks, txHash: null, explorerUrl: bought.ccdexplorer, idpName: v.idpName, resource: req.resource, source: req.source });
    await deps.record(receipt, v.ownerAccount);
    return {
      status: 200,
      headers: { "cache-control": "no-store", "x-herald-pass-remaining": String(left) },
      body: { verdict: "admitted", via: "pass", resource: req.resource, data, receipt: { id: receipt.id, badge: v.badge, txHash: null, boughtIn: claims.tx, explorer: bought, usesLeft: left, note: "Pass reused, no new payment." }, checks },
      receipt,
    };
  }

  // 8. Payment required
  if (deps.priceGuard && !deps.priceGuard.ok) {
    await add({ step: 8, id: "payment", status: "fail", detail: deps.priceGuard.error ?? "The price is misconfigured." });
    return { status: 503, headers: { "cache-control": "no-store", "retry-after": "300" }, body: { verdict: "unavailable", reasons: [deps.priceGuard.error ?? "The price is misconfigured."], checks, badge: v.badge }, receipt: null };
  }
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
    price: { amount: priceMicroCcd, asset },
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
      detail: deps.pass?.secret
        ? `402: pay ${priceText} for a ${deps.pass.minutes}-minute pass (up to ${deps.pass.maxUses} requests). The fee is sponsored by Herald.`
        : `402: pay ${priceText}. The fee is sponsored by Herald.`,
      evidence: { amountAtomic: priceMicroCcd, payTo, asset, network: NETWORK, feePayer: typeof feePayer === "string" ? feePayer : null },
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
    const overlap = isNonceOverlap(vr.invalidReason);
    await add({ step: 8, id: "payer", status: "fail", detail: borrowed ? REASONS.borrowed : overlap ? `${REASONS.nonceOverlap} (${vr.invalidReason})` : `${REASONS.paymentInvalid} (${vr.invalidReason})` });
    return refuse(borrowed ? REASONS.borrowed : overlap ? REASONS.nonceOverlap : REASONS.paymentInvalid);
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
    const overlap = isNonceOverlap(reason);
    await add({ step: 9, id: "settle", status: "fail", detail: borrowed ? REASONS.borrowed : overlap ? `${REASONS.nonceOverlap} (${reason})` : `${REASONS.settleFailed} (${reason ?? "error"})` });
    return refuse(borrowed ? REASONS.borrowed : overlap ? REASONS.nonceOverlap : REASONS.settleFailed);
  }
  if (!settled.success || !settled.transaction) {
    if (isNonceOverlap(settled.errorReason)) {
      await add({ step: 9, id: "settle", status: "fail", detail: `${REASONS.nonceOverlap} (${settled.errorReason})`, evidence: { txHash: null } });
      return refuse(REASONS.nonceOverlap);
    }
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

  // 11. Admitted, with a pass for the next requests.
  const sponsorFee = facts?.sponsorCostMicroCcd ?? null;
  // The fee comes from the settle result (finalized summary), never a constant.
  const paid = paidLine({ priceAtomic: priceMicroCcd, asset, sponsorFeeMicroCcd: sponsorFee, measured: false, maxUses: deps.pass?.secret ? deps.pass.maxUses : 1, unit: req.resource.startsWith("crawl:") ? "articles" : "requests" });
  // Publisher doors (the Dispatch and /api/p/<id>) pay the publisher; Herald's own resources pay Herald.
  const spread = spreadLine({ priceAtomic: priceMicroCcd, asset, sponsorFeeMicroCcd: sponsorFee, payee: req.resource.startsWith("crawl:") || req.resource.startsWith("p.") ? "publisher" : "Herald" });
  let pass: { token: string; claims: PassClaims } | null = null;
  if (deps.pass?.secret) {
    pass = issuePass({ badge: v.badge!, wallet: v.expectedPayer!, scope, tx: settled.transaction, minutes: deps.pass.minutes, max: deps.pass.maxUses }, deps.pass.secret);
    await deps.pass.store.use(pass.claims).catch(() => -2); // this request is the pass's first use
  }
  const data = await resource.produce();
  await add({ step: 10, id: "admitted", status: "pass" });
  const receipt = newReceipt({ badge: v.badge, verdict: "admitted", reasons: [spread], checks, txHash: settled.transaction, explorerUrl: links.ccdexplorer, idpName: v.idpName, resource: req.resource, source: req.source });
  await deps.record(receipt, v.ownerAccount);
  return {
    status: 200,
    headers: { "cache-control": "no-store", "PAYMENT-RESPONSE": encodePaymentResponseHeader(settled), ...(pass ? { "X-Herald-Pass": pass.token, "x-herald-pass-remaining": String(pass.claims.max - 1) } : {}) },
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
        paid,
        spread,
        pass: pass ? { token: pass.token, expiresAt: new Date(pass.claims.exp).toISOString(), uses: pass.claims.max, scope } : null,
        feePaidByYou: facts?.senderCostMicroCcd != null ? `${Number(facts.senderCostMicroCcd) / 1e6} CCD` : "0 CCD (sponsored)",
        whoStandsBehind: "A real person, over 18, birthday never shown, proved with Concordium ID. Herald never learns who.",
      },
      checks,
    },
    receipt,
  };
}

export type { FreeVerdict };
