/**
 * Real @x402/concordium client + real facilitator verify/settle logic (all 9 rules incl. the sender's
 * ed25519 signature) + Herald's door and binding hooks. Only gRPC reads/writes are faked, with throwaway keys.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createPrivateKey, createPublicKey, randomBytes } from "node:crypto";
import { AccountAddress, buildBasicAccountSigner, CcdAmount, SequenceNumber } from "@concordium/web-sdk";
import { x402Facilitator } from "@x402/core/facilitator";
import { x402ResourceServer } from "@x402/core/server";
import { ExactConcordiumScheme as ClientScheme } from "@x402/concordium/exact/client";
import { ExactConcordiumScheme as FacilitatorScheme } from "@x402/concordium/exact/facilitator";
import { ExactConcordiumScheme as ServerScheme } from "@x402/concordium/exact/server";
import type { FacilitatorConcordiumSigner } from "@x402/concordium";
import { knock, resetSeenPayments, type DoorDeps } from "@/lib/door";
import { clearBadgeCache, REASONS } from "@/lib/badge";
import { LocalFacilitatorClient, NETWORK, withBindingHooks } from "@/lib/x402";
import { visit, type Transport } from "@/lib/visitor";
import { fakeDeps, VALID } from "./helpers";

const WALLET = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6"; // agentWallet of fixture badge
const STRANGER = "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB";
const SPONSOR = "3oPfuWN3BfDHa2GFstC9SkrSFkTWFKdrg2c9cLdpGjphewLJeL";
const PAYTO = "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8";

function keypair() {
  const seed = randomBytes(32);
  const priv = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]), format: "der", type: "pkcs8" });
  const pub = createPublicKey(priv).export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
  return { seed: seed.toString("hex"), pub };
}
const keys: Record<string, { seed: string; pub: string }> = { [WALLET]: keypair(), [STRANGER]: keypair(), [SPONSOR]: keypair() };
const NONCE = 5n;

function accountInfo(addr: string) {
  return {
    accountAddress: AccountAddress.fromBase58(addr),
    accountThreshold: 1,
    accountNonce: NONCE,
    accountAmount: CcdAmount.fromMicroCcd(50_000_000n),
    accountCredentials: { 0: { v: 0, value: { type: "normal", contents: { ipIdentity: 0, credentialPublicKeys: { threshold: 1, keys: { 0: { schemeId: "Ed25519", verifyKey: keys[addr]!.pub } } } } } } },
  };
}

// Client side: the real scheme, with its gRPC nonce lookup pointed at a fake.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(ClientScheme.prototype as any).createGrpcClient = () => ({ getNextAccountNonce: async () => ({ nonce: SequenceNumber.create(NONCE) }) });

function sponsorSigner() {
  const submitted: unknown[] = [];
  const s: FacilitatorConcordiumSigner & { submitted: unknown[] } = {
    submitted,
    getAddress: () => SPONSOR,
    getNetwork: () => NETWORK,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getAccountInfo: async (a: string) => accountInfo(a) as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    addSponsorSignature: async (tx) => tx as any,
    submitTransaction: async (j) => {
      submitted.push(j);
      return "ef".repeat(32);
    },
    waitForFinalization: async (h) => ({ txHash: h, status: "finalized", sender: WALLET, recipient: PAYTO, amount: "1000000", asset: "CCD" }),
    getTokenBalance: async () => undefined,
    getTokenDecimals: async () => 6,
  };
  return s;
}

async function door() {
  const signer = sponsorSigner();
  const fac = new x402Facilitator().register(NETWORK, new FacilitatorScheme({ signer }));
  const rs = withBindingHooks(new x402ResourceServer(new LocalFacilitatorClient(fac)).register(NETWORK, new ServerScheme()));
  await rs.initialize();
  const deps: DoorDeps = {
    badge: fakeDeps(),
    resourceServer: async () => rs,
    resources: { headline: { description: "t", produce: async () => ({ ok: 1 }) } },
    payTo: PAYTO,
    priceMicroCcd: "1000000",
    record: async () => true,
  };
  const t: Transport = async (headers) => {
    const r = await knock({ resource: "headline", url: "https://h/api/door/headline", source: "test", headers }, deps);
    return { status: r.status, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k.toLowerCase(), v])), body: r.body };
  };
  return { t, signer };
}

const wallet = (a: string) => ({ address: AccountAddress.fromBase58(a), signer: buildBasicAccountSigner(keys[a]!.seed) });

beforeEach(() => {
  clearBadgeCache();
  resetSeenPayments();
});

describe("real x402 Concordium client + facilitator through Herald's door", () => {
  it("badged: the official client signs a sponsored V1 transfer, the facilitator verifies it, Herald settles and admits", async () => {
    const { t, signer } = await door();
    const r = await visit("badged", t, { badges: { badged: VALID }, wallets: { badged: wallet(WALLET) } });
    expect(r.final.status).toBe(200);
    expect(signer.submitted).toHaveLength(1);
  });

  it("borrowed: a validly signed payment from the stranger's own key is refused at step 8 and never submitted", async () => {
    const { t, signer } = await door();
    const r = await visit("borrowed", t, { badges: { badged: VALID }, wallets: { stranger: wallet(STRANGER) } });
    expect(r.final.status).toBe(403);
    expect(r.final.body.reasons).toEqual([REASONS.borrowed]);
    expect(signer.submitted).toHaveLength(0);
  });

  it("spoofed sender: the stranger signs but claims to be the agentWallet; the facilitator's signature check rejects it", async () => {
    const { t, signer } = await door();
    // Stranger's key, agentWallet's address: header.sender says WALLET, signature is by the stranger's key.
    const spoof = { address: AccountAddress.fromBase58(WALLET), signer: buildBasicAccountSigner(keys[STRANGER]!.seed) };
    const r = await visit("badged", t, { badges: { badged: VALID }, wallets: { badged: spoof } });
    expect(r.final.status).toBe(403);
    expect(r.final.body.reasons).toEqual([REASONS.paymentInvalid]);
    const payer = (r.final.body.checks as { id: string; detail?: string }[]).find((c) => c.id === "payer");
    expect(payer?.detail).toContain("invalid_sender_signature");
    expect(signer.submitted).toHaveLength(0);
  });
});
