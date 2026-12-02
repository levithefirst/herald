/**
 * Badge parsing and the free part of the door: steps 1 to 6.
 * Every step writes one Check with pass | fail | skip, a short human label and raw evidence.
 */
import { CIS8_EXAMPLE_BADGE } from "./examples";
import { NONCE_OVERLAP, PAYMENT_INVALID, REVOKED_REASON, SETTLE_FAILED } from "./reasons";
import { explorerTx } from "./explorer";
import { createHash } from "node:crypto";
import { tokenAddressFromBase58 } from "@concordium/web-sdk";
import { BADGE_EXTENSION_URI, TESTNET_CHAIN } from "./config";
import { RegistryError, type CheckBadge, type ExternalReference, type RegistryClient } from "./registry";
import { checkLinkedKey, LINKED_MESSAGES, shortAddress } from "./linkedkey";
import type { IdentitySource } from "./identity";

export type CheckStatus = "pass" | "fail" | "skip";
import { STEP_LABELS, stepOf, type StepId } from "./steps";
export { STEP_LABELS, STEP_ORDER, stepOf, FREE_STEPS, type StepId } from "./steps";

export interface Check {
  step: number;
  id: StepId;
  label: string;
  status: CheckStatus;
  detail?: string;
  evidence?: Record<string, string | number | boolean | null>;
}

export const REASONS = {
  noBadge: "No badge. Nobody has vouched for this agent.",
  notABadge: "That isn't a valid badge.",
  untrusted: "Badge is from a registry I don't trust.",
  noAgent: "No agent with this badge.",
  revoked: REVOKED_REASON,
  cardChanged: "The agent's card was changed after it was registered.",
  badgeBroken: "The agent's card doesn't carry a valid Concordium badge.",
  noPerson: "Nobody has proved that a real person, over 18, birthday never shown, stands behind this badge yet.",
  reverifyDown: "I couldn't re-check the owner's Concordium ID proof against the chain right now, so I'm not letting anyone pay. Try again in a minute.",
  personUnconfirmed: "I couldn't confirm that a real person, over 18, birthday never shown, stands behind this agent right now, so I'm keeping the door shut.",
  registryDown: "I couldn't reach the Agent Registry, so I'm keeping the door shut.",
  cardUnreadable: "I couldn't read the agent's card to check it myself.",
  borrowed: "This agent paid with a wallet that isn't the one its owner registered. Looks like a borrowed badge.",
  paymentInvalid: PAYMENT_INVALID,
  settleFailed: SETTLE_FAILED,
  nonceOverlap: NONCE_OVERLAP,
} as const;




export interface ParsedBadge {
  /** Short Base58Check token address, e.g. JyP9YSCVSSoVnymrwPth6 */
  short: string;
  contract: { index: bigint; subindex: bigint };
  tokenIdHex: string;
}

/** Accepts the short form or CAIP-19 `ccd:<chain>/cis-2:<short>`. Throws on anything else. */
export function parseBadge(input: string, defaultChain: string = TESTNET_CHAIN): ParsedBadge & { chain: string } {
  const raw = input.trim();
  let chain: string = defaultChain;
  let short = raw;
  const caip = raw.match(/^(ccd:[0-9a-f]{32})\/cis-2:([1-9A-HJ-NP-Za-km-z]+)$/);
  if (caip) {
    chain = caip[1]!;
    short = caip[2]!;
  } else if (raw.includes(":")) {
    throw new Error("unrecognised badge format");
  }
  if (!/^[1-9A-HJ-NP-Za-km-z]{8,64}$/.test(short)) throw new Error("not base58");
  const ta = tokenAddressFromBase58(short);
  return {
    chain,
    short,
    contract: { index: ta.contract.index, subindex: ta.contract.subindex },
    tokenIdHex: ta.id,
  };
}

export function isTrusted(contract: { index: bigint; subindex: bigint }, allow: { index: bigint; subindex: bigint }[]) {
  return allow.some((a) => a.index === contract.index && a.subindex === contract.subindex);
}

/** Reads the badge out of an Agent Card: A2A extension first, legacy top-level `concordium` block second. */
export function badgeFromCard(card: unknown): string | null {
  if (!card || typeof card !== "object") return null;
  const c = card as {
    capabilities?: { extensions?: { uri?: string; params?: { tokenAddress?: string | null } }[] };
    concordium?: { tokenAddress?: string | null; badge?: string | null };
  };
  const ext = c.capabilities?.extensions?.find((e) => e?.uri === BADGE_EXTENSION_URI);
  const fromExt = ext?.params?.tokenAddress;
  if (typeof fromExt === "string" && fromExt) return fromExt;
  const legacy = c.concordium?.tokenAddress ?? c.concordium?.badge;
  return typeof legacy === "string" && legacy ? legacy : null;
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Refuses non-https and obvious private/loopback hosts before Herald fetches a URL it read from chain. */
export function assertFetchableUrl(url: string) {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error("only https card URLs are fetched");
  const h = u.hostname.toLowerCase();
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h.startsWith("[")
  ) {
    throw new Error("card host is not public");
  }
}

export type CardFetcher = (url: string) => Promise<{ status: number; bytes: Uint8Array }>;

export const defaultCardFetcher: CardFetcher = async (url) => {
  assertFetchableUrl(url);
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000), headers: { accept: "application/json" } });
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > 256 * 1024) throw new Error("card larger than 256 KiB");
  return { status: res.status, bytes: buf };
};

export interface BadgeDeps {
  registry: Pick<RegistryClient, "checkBadge" | "getAgentWallet" | "agentOf" | "ownerOfKey"> & Partial<Pick<RegistryClient, "revokeTx">>;
  identity: IdentitySource;
  fetchCard: CardFetcher;
  trusted: { index: bigint; subindex: bigint }[];
  /** The chain badges must be on (CAIP-2). Testnet unless a read-only mainnet check says otherwise. */
  chain?: string;
  now?: () => number;
}

/** What the door learns in steps 1 to 6. `ownerAccount` and `agentWallet` stay server-side. */
export interface FreeVerdict {
  passed: boolean;
  checks: Check[];
  reasons: string[];
  badge: string | null;
  tokenId: string | null;
  idpName: string | null;
  proof: import("./identity").PersonProof | null;
  /** Ethereum address the agent also runs as (CIS-8), if linked. Public. */
  linkedAddress: string | null;
  /** Server-only. Never returned to clients or written to public receipts. */
  ownerAccount: string | null;
  /** Server-only. The account that must sign the payment (agentWallet, fallback owner). */
  expectedPayer: string | null;
  expectedPayerSource: "agentWallet" | "owner" | null;
}

export interface BadgeInput {
  badge?: string | null;
  cardUrl?: string | null;
  /** Where the badge came from, shown as step 1 evidence: "URL path", "query", or the header (default). */
  source?: "URL path" | "query" | "X-Agent-Badge header";
}

// 60 s cache of the registry-derived facts per badge (respects the registry's rate limit).
type CacheEntry = {
  at: number;
  cb: CheckBadge;
  wallet: string | null;
  ownHash: string | null;
  ownStatus: number | null;
  ownError: string | null;
  externalRef: ExternalReference | null;
  externalRefError: boolean;
};
const CACHE_MS = 60_000;
const cache = new Map<string, CacheEntry>();
export function clearBadgeCache() {
  cache.clear();
}

export async function runFreeChecks(input: BadgeInput, deps: BadgeDeps, onCheck?: (c: Check) => void | Promise<void>): Promise<FreeVerdict> {
  const now = deps.now ?? Date.now;
  const checks: Check[] = [];
  const v: FreeVerdict = {
    passed: false,
    checks,
    reasons: [],
    badge: null,
    tokenId: null,
    idpName: null,
    proof: null,
    linkedAddress: null,
    ownerAccount: null,
    expectedPayer: null,
    expectedPayerSource: null,
  };
  const push = async (c: Omit<Check, "label"> & { label?: string }) => {
    const full: Check = { label: STEP_LABELS[c.id], ...c, step: stepOf(c.id) };
    checks.push(full);
    if (onCheck) await onCheck(full);
    return full;
  };
  const refuse = async (step: number, id: StepId, reason: string, evidence?: Check["evidence"]) => {
    await push({ step, id, status: "fail", detail: reason, evidence });
    v.reasons.push(reason);
    return v;
  };

  // 1. Badge present
  let badgeStr = input.badge?.trim() || null;
  let source: string = input.source ?? "X-Agent-Badge header";
  if (!badgeStr && input.cardUrl) {
    source = "X-Agent-Card";
    try {
      const { status, bytes } = await deps.fetchCard(input.cardUrl);
      if (status === 200) badgeStr = badgeFromCard(JSON.parse(new TextDecoder().decode(bytes)));
    } catch {
      /* falls through to "no badge" */
    }
  }
  if (!badgeStr) return refuse(1, "badge", REASONS.noBadge, { source: input.cardUrl ? "card had no badge" : "no header" });
  v.badge = badgeStr;
  await push({ step: 1, id: "badge", status: "pass", evidence: { badge: badgeStr, source } });

  // 2. Trusted registry
  let parsed: ReturnType<typeof parseBadge>;
  try {
    parsed = parseBadge(badgeStr, deps.chain ?? TESTNET_CHAIN);
  } catch {
    return refuse(2, "registry", REASONS.notABadge, { badge: badgeStr });
  }
  const contract = `<${parsed.contract.index},${parsed.contract.subindex}>`;
  if (parsed.chain !== (deps.chain ?? TESTNET_CHAIN) || !isTrusted(parsed.contract, deps.trusted)) {
    return refuse(2, "registry", REASONS.untrusted, { contract, chain: parsed.chain });
  }
  v.badge = parsed.short;
  await push({ step: 2, id: "registry", status: "pass", evidence: { contract, chain: parsed.chain } });

  // 3. Registered and active (hosted registry, cached 60 s)
  let entry = cache.get(parsed.short);
  if (!entry || now() - entry.at > CACHE_MS) {
    try {
      const cb = await deps.registry.checkBadge(parsed.short);
      let wallet: string | null = null;
      let ownHash: string | null = null;
      let ownStatus: number | null = null;
      let ownError: string | null = null;
      let externalRef: ExternalReference | null = null;
      let externalRefError = false;
      if (cb.on_chain && cb.token_id !== undefined) {
        try {
          externalRef = (await deps.registry.agentOf(String(cb.token_id)))?.external_reference ?? null;
        } catch {
          externalRefError = true;
        }
        try {
          wallet = (await deps.registry.getAgentWallet(String(cb.token_id))).agent_wallet;
        } catch {
          wallet = null;
        }
        const uri = cb.on_chain.agent_uri;
        if (uri && cb.on_chain.status === "Active") {
          try {
            const r = await deps.fetchCard(uri);
            ownStatus = r.status;
            ownHash = r.status === 200 ? sha256Hex(r.bytes) : null;
          } catch (e) {
            ownError = e instanceof Error ? e.message : "fetch failed";
          }
        }
      }
      entry = { at: now(), cb, wallet, ownHash, ownStatus, ownError, externalRef, externalRefError };
      cache.set(parsed.short, entry);
    } catch (e) {
      if (e instanceof RegistryError && e.status === 404) return refuse(3, "active", REASONS.noAgent, { badge: parsed.short });
      if (e instanceof RegistryError && e.status === 409) return refuse(3, "active", REASONS.revoked, { badge: parsed.short });
      if (e instanceof RegistryError && e.status === 400) return refuse(3, "active", REASONS.notABadge, { badge: parsed.short });
      // Fail closed: registry down means nobody gets in.
      return refuse(3, "active", REASONS.registryDown, { error: e instanceof Error ? e.message.slice(0, 120) : "unknown" });
    }
  }
  const { cb } = entry;
  if (!cb.on_chain || cb.checks.on_chain_agent_found === false) return refuse(3, "active", REASONS.noAgent, { badge: parsed.short });
  v.tokenId = String(cb.token_id);
  v.ownerAccount = cb.on_chain.owner_account;
  if (cb.on_chain.status !== "Active" || cb.checks.status_active === false) {
    const revokeTx = deps.registry.revokeTx ? await deps.registry.revokeTx(v.tokenId).catch(() => null) : null;
    return refuse(3, "active", REASONS.revoked, {
      tokenId: v.tokenId,
      status: cb.on_chain.status,
      revokeTx,
      ccdexplorer: revokeTx ? `https://ccdexplorer.io/testnet/transaction/${revokeTx}` : null,
      registryEntry: `https://agent-registry-mcp.concordium.com/v1/badge-check/${parsed.short}`,
    });
  }
  await push({ step: 3, id: "active", status: "pass", evidence: { tokenId: v.tokenId, status: cb.on_chain.status } });

  // 4. Card untouched: registry's verdict AND Herald's own re-fetch must both match the on-chain hash.
  const onChainHash = cb.on_chain.metadata_hash_hex ?? null;
  const ev = {
    agentUri: cb.on_chain.agent_uri ?? null,
    onChainHash,
    registryHash: cb.card_sha256 ?? null,
    heraldHash: entry.ownHash,
  };
  if (cb.checks.hash_matches_on_chain !== true) return refuse(4, "card", REASONS.cardChanged, ev);
  if (!entry.ownHash) return refuse(4, "card", REASONS.cardUnreadable, { ...ev, heraldFetchStatus: entry.ownStatus, heraldError: entry.ownError });
  if (entry.ownHash !== onChainHash) return refuse(4, "card", REASONS.cardChanged, ev);
  await push({ step: 4, id: "card", status: "pass", evidence: ev });

  // 5. Badge well-formed. Warnings shown, errors fatal.
  const errors = cb.issues.filter((i) => i.severity === "error");
  const warnings = cb.issues.filter((i) => i.severity !== "error");
  if (!cb.badge_valid || errors.length) {
    return refuse(5, "wellformed", REASONS.badgeBroken, {
      issues: errors.map((i) => `${i.field ?? "badge"}: ${i.message}`).join(" | ") || "badge_valid=false",
    });
  }
  await push({
    step: 5,
    id: "wellformed",
    status: "pass",
    detail: warnings.length ? `${warnings.length} warning(s): ${warnings.map((w) => w.message).join("; ")}` : undefined,
    evidence: { badge_valid: true, warnings: warnings.length },
  });

  // 6. Linked key: if the agent says it also runs as an Ethereum key (CIS-8), that link must hold on chain.
  if (entry.externalRefError) return refuse(6, "linked", LINKED_MESSAGES.unreadable, { why: "unreadable" });
  const lk = await checkLinkedKey(entry.externalRef, { owner: cb.on_chain.owner_account, agentWallet: entry.wallet }, (k) => deps.registry.ownerOfKey(k));
  if (lk.status === "fail") return refuse(6, "linked", lk.reason, { why: lk.why });
  if (!lk.linked) {
    await push({ step: 6, id: "linked", status: "pass", detail: `Not linked to a key elsewhere. Linking is optional; badge ${CIS8_EXAMPLE_BADGE} shows one linked to an Ethereum key (CIS-8).`, evidence: { linked: false } });
  } else {
    v.linkedAddress = lk.address;
    await push({
      step: 6,
      id: "linked",
      status: "pass",
      detail: lk.address
        ? `Also runs as ${shortAddress(lk.address)} on Ethereum (CIS-8, signature-checked on chain).`
        : `Also runs as a ${lk.keyType} key on ${lk.namespace} (CIS-8, signature-checked on chain).`,
      evidence: { linked: true, address: lk.address, namespace: lk.namespace, registry: "<12801,0>", boundTo: lk.boundTo },
    });
  }

  // 7. A person stands behind it: the owner proved the Concordium ID statement (born at least 18 years ago), bound to this badge.
  const idr = await deps.identity.lookup(cb.on_chain.owner_account, parsed.short);
  if (idr.status === "fail") {
    return refuse(6, "person", idr.reason, { why: idr.why, howToProve: `/prove/${parsed.short}` });
  }
  if (idr.status === "skip") {
    await push({ step: 6, id: "person", status: "skip", detail: idr.reason });
  } else {
    v.idpName = idr.idpName;
    v.proof = idr.proof;
    const unverified = idr.proof.reverified !== true;
    await push({
      step: 7,
      id: "person",
      // A proof on file that couldn't be re-checked against the chain is a warning (skip), never a pass.
      status: unverified ? "skip" : "pass",
      detail: unverified
        ? "Proof on file, but I couldn't re-check it against the chain right now. The paid door stays shut until I can."
        : `A real person, over 18, birthday never shown, stands behind this agent: its owner proved it once with Concordium ID (zero-knowledge, nothing personal shown), valid 30 days, re-checked against the chain on every paid visit.${idr.idpName ? ` Identity Provider: ${idr.idpName}.` : ""}`,
      evidence: {
        proof: idr.proof.statement,
        verifiedAt: idr.proof.verifiedAt,
        blockHash: idr.proof.blockHash,
        reverified: idr.proof.reverified,
        attestation: `/api/id/attestation/${parsed.short}`,
        anchorTx: idr.proof.anchorTx ? explorerTx(idr.proof.anchorTx).ccdexplorer : null,
        anchor: idr.proof.anchorTx ? null : "pending, retried on the next re-check",
        identityProvider: idr.idpName,
      },
    });
  }

  v.expectedPayer = entry.wallet ?? cb.on_chain.owner_account;
  v.expectedPayerSource = entry.wallet ? "agentWallet" : "owner";
  v.passed = true;
  return v;
}

/** Client-safe view: no owner account, no expected payer. */
export function publicVerdict(v: FreeVerdict) {
  return {
    // "warn": every step passed or was skipped, but at least one couldn't be confirmed (e.g. the proof couldn't be
    // re-checked against the chain). Never shown as a pass; the paid door refuses in that state.
    verdict: !v.passed ? ("refused" as const) : v.checks.some((c) => c.status === "skip") ? ("warn" as const) : ("pass" as const),
    warnings: v.checks.filter((c) => c.status === "skip").map((c) => c.detail ?? c.label),
    badge: v.badge,
    tokenId: v.tokenId,
    idpName: v.idpName,
    proof: v.proof,
    linkedAddress: v.linkedAddress,
    reasons: v.reasons,
    checks: v.checks,
  };
}
