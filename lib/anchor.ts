/**
 * On-chain anchor for each Concordium ID attestation: one RegisterData transaction from the facilitator
 * sponsor account carrying `herald:attest:v1:<badge>:<sha256 of the presentation JSON>` as a CBOR text
 * string (explorers decode it). Anyone can recompute the hash from /api/id/attestation/<badge>.
 * A failed anchor never fails the door: the row stays "anchor pending" and the next re-check retries.
 */
import { createHash } from "node:crypto";
import type { Attestation } from "./idstore";

/** Concordium's RegisterData limit. */
export const ANCHOR_MAX_BYTES = 256;

export function presentationHash(presentation: unknown): string {
  return createHash("sha256").update(JSON.stringify(presentation)).digest("hex");
}

export function anchorText(badge: string, presentation: unknown): string {
  return `herald:attest:v1:${badge}:${presentationHash(presentation)}`;
}

/** CBOR major type 3 (text string). */
export function cborText(s: string): Buffer {
  const b = Buffer.from(s, "utf8");
  const head = b.length < 24 ? Buffer.from([0x60 + b.length]) : b.length < 256 ? Buffer.from([0x78, b.length]) : Buffer.from([0x79, b.length >> 8, b.length & 0xff]);
  return Buffer.concat([head, b]);
}

/** The RegisterData bytes. Throws if they would not fit on chain. */
export function anchorData(badge: string, presentation: unknown): Buffer {
  const data = cborText(anchorText(badge, presentation));
  if (data.length > ANCHOR_MAX_BYTES) throw new Error(`anchor payload is ${data.length} bytes, over ${ANCHOR_MAX_BYTES}`);
  return data;
}

export interface AnchorDeps {
  /** Submits RegisterData and waits for finalization. */
  send: (data: Buffer) => Promise<{ txHash: string; outcome: "success" | "rejected" }>;
  /** Stores the tx on the row, only if the row is still the attestation that was anchored. */
  save: (badge: string, verifiedAt: string, txHash: string) => Promise<void>;
}

export type AnchorResult = { status: "anchored"; txHash: string } | { status: "pending"; reason: string };

const inFlight = new Set<string>();

export async function anchorAttestation(a: Attestation, d: AnchorDeps): Promise<AnchorResult> {
  if (a.anchorTx) return { status: "anchored", txHash: a.anchorTx };
  const key = `${a.badge}:${a.verifiedAt}`;
  if (inFlight.has(key)) return { status: "pending", reason: "already anchoring" };
  inFlight.add(key);
  try {
    const r = await d.send(anchorData(a.badge, a.presentation));
    if (r.outcome !== "success") return { status: "pending", reason: `anchor tx ${r.txHash} was rejected` };
    await d.save(a.badge, a.verifiedAt, r.txHash);
    return { status: "anchored", txHash: r.txHash };
  } catch (e) {
    return { status: "pending", reason: e instanceof Error ? e.message.slice(0, 160) : "anchor failed" };
  } finally {
    inFlight.delete(key);
  }
}
