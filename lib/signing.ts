/**
 * Shared by every signing script: registry builder output -> Update transaction to the
 * registry contract -> sign with the owner key -> submit over gRPC -> wait for finalization.
 * Never prints key material. Testnet contracts only.
 */
import {
  AccountAddress,
  CcdAmount,
  ContractAddress,
  DataBlob,
  Energy,
  Parameter,
  ReceiveName,
  SequenceNumber,
  TransactionExpiry,
  TransactionHash,
  Transaction,
  type AccountSigner,
} from "@concordium/web-sdk";
import type { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { TESTNET_CIS8, TESTNET_REGISTRY } from "./config";
import type { BuilderOutput } from "./registry";
import { explorerTx } from "./explorer";

export interface TxSummary {
  contract: string;
  receiveName: string;
  entrypoint: string;
  maxEnergy: number;
  parameterBytes: number;
  sender: string | null;
  network: string;
}

const ALLOWED = [TESTNET_REGISTRY, TESTNET_CIS8];

export function summarize(b: BuilderOutput): TxSummary {
  if (b.network !== "testnet") throw new Error(`refusing: builder output is for ${b.network}, not testnet`);
  const allowed = ALLOWED.some((a) => BigInt(b.contract_address.index) === a.index && BigInt(b.contract_address.subindex) === a.subindex);
  if (!allowed) throw new Error(`refusing: contract <${b.contract_address.index},${b.contract_address.subindex}> is not the testnet registry`);
  const dot = b.receive_name.indexOf(".");
  return {
    contract: `<${b.contract_address.index},${b.contract_address.subindex}>`,
    receiveName: b.receive_name,
    entrypoint: b.receive_name.slice(dot + 1),
    maxEnergy: b.suggested_energy,
    parameterBytes: b.parameter_hex.length / 2,
    sender: b.sender ?? null,
    network: b.network,
  };
}

/** Builds the unsigned Update transaction (sender pays its own fee; registry txs are not sponsored). */
export function buildUpdate(b: BuilderOutput, sender: AccountAddress.Type, nonce: SequenceNumber.Type, expiryMinutes = 5) {
  summarize(b);
  return Transaction.updateContract(
    {
      amount: CcdAmount.zero(),
      address: ContractAddress.create(BigInt(b.contract_address.index), BigInt(b.contract_address.subindex)),
      receiveName: ReceiveName.fromStringUnchecked(b.receive_name),
      message: Parameter.fromHexString(b.parameter_hex),
    },
    Energy.create(b.suggested_energy),
  )
    .addMetadata({ sender, nonce, expiry: TransactionExpiry.futureMinutes(expiryMinutes) })
    .build();
}

export interface SendResult {
  txHash: string;
  explorerUrl: string;
  ccdscanUrl: string;
  outcome: "success" | "rejected";
  rejectReason?: string;
  blockHash: string;
}

const WALLET_PROXY = process.env.CONCORDIUM_WALLET_PROXY_URL || "https://wallet-proxy.testnet.concordium.com";

/** True when transactions should go through the testnet wallet-proxy REST API instead of gRPC
 * (for operator boxes whose egress blocks gRPC on port 20000). */
export function viaWalletProxy() {
  return process.env.CONCORDIUM_SUBMIT_VIA === "wallet-proxy";
}

/** Same as signAndSend, but nonce, submission and finalization go through the testnet wallet-proxy. */
export async function signAndSendViaWalletProxy(b: BuilderOutput, wallet: { address: AccountAddress.Type; signer: AccountSigner }): Promise<SendResult> {
  return sendBuiltViaWalletProxy((nonce) => buildUpdate(b, wallet.address, nonce), wallet);
}

type Built = ReturnType<typeof buildUpdate> | ReturnType<typeof buildRegisterData>;

/** RegisterData (at most 256 bytes) from the given sender, paid by the sender. */
export function buildRegisterData(data: Buffer, sender: AccountAddress.Type, nonce: SequenceNumber.Type, expiryMinutes = 5) {
  if (data.length > 256) throw new Error(`refusing: register data is ${data.length} bytes, over 256`);
  return Transaction.registerData({ data: new DataBlob(new Uint8Array(data).buffer) })
    .addMetadata({ sender, nonce, expiry: TransactionExpiry.futureMinutes(expiryMinutes) })
    .build();
}

/** Signs and submits a RegisterData transaction over gRPC, or the wallet-proxy when gRPC isn't available. */
export async function sendRegisterData(data: Buffer, wallet: { address: AccountAddress.Type; signer: AccountSigner }, client?: ConcordiumGRPCNodeClient): Promise<SendResult> {
  const build = (nonce: SequenceNumber.Type) => buildRegisterData(data, wallet.address, nonce);
  if (viaWalletProxy() || !client) return sendBuiltViaWalletProxy(build, wallet);
  return sendBuiltViaGrpc(build, wallet, client);
}

async function sendBuiltViaWalletProxy(build: (nonce: SequenceNumber.Type) => Built, wallet: { address: AccountAddress.Type; signer: AccountSigner }): Promise<SendResult> {
  if (!WALLET_PROXY.includes("testnet")) throw new Error("refusing: wallet-proxy fallback is testnet only");
  const n = await fetch(`${WALLET_PROXY}/v0/accNonce/${wallet.address.address}`);
  if (!n.ok) throw new Error(`wallet-proxy nonce lookup failed: ${n.status}`);
  const { nonce } = (await n.json()) as { nonce: number };
  const tx = build(SequenceNumber.create(BigInt(nonce)));
  const finalized = await Transaction.signAndFinalize(tx, wallet.signer);
  const raw = Transaction.serializeBlockItem(finalized);
  const r = await fetch(`${WALLET_PROXY}/v0/submitRawTransaction`, { method: "PUT", body: Buffer.from(raw) });
  const text = await r.text();
  if (!r.ok) throw new Error(`wallet-proxy submit failed: ${r.status} ${text.slice(0, 200)}`);
  const txHash = (JSON.parse(text) as { submissionId: string }).submissionId;
  const deadline = Date.now() + 120_000;
  for (;;) {
    const st = (await (await fetch(`${WALLET_PROXY}/v0/submissionStatus/${txHash}`)).json()) as {
      status: string; outcome?: string; rejectReason?: unknown; blockHashes?: string[];
    };
    if (st.status === "finalized") {
      const links = explorerTx(txHash);
      const rejected = st.outcome !== "success";
      return {
        txHash,
        explorerUrl: links.ccdexplorer,
        ccdscanUrl: links.ccdscan,
        outcome: rejected ? "rejected" : "success",
        rejectReason: rejected ? JSON.stringify(st.rejectReason ?? st.outcome) : undefined,
        blockHash: st.blockHashes?.[0] ?? "",
      };
    }
    if (st.status === "absent" && Date.now() > deadline - 100_000) throw new Error(`transaction ${txHash} not found by wallet-proxy`);
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${txHash} to finalize`);
    await new Promise((res) => setTimeout(res, 2_000));
  }
}

export async function signAndSend(b: BuilderOutput, wallet: { address: AccountAddress.Type; signer: AccountSigner }, client?: ConcordiumGRPCNodeClient): Promise<SendResult> {
  if (b.sender && b.sender !== wallet.address.address) {
    throw new Error(`refusing: payload was built for sender ${b.sender} but the loaded wallet is ${wallet.address.address}`);
  }
  if (viaWalletProxy() || !client) return signAndSendViaWalletProxy(b, wallet);
  return sendBuiltViaGrpc((nonce) => buildUpdate(b, wallet.address, nonce), wallet, client);
}

async function sendBuiltViaGrpc(build: (nonce: SequenceNumber.Type) => Built, wallet: { address: AccountAddress.Type; signer: AccountSigner }, client: ConcordiumGRPCNodeClient): Promise<SendResult> {
  const { nonce } = await client.getNextAccountNonce(wallet.address);
  const tx = build(nonce);
  const finalized = await Transaction.signAndFinalize(tx, wallet.signer);
  const hash = await client.sendTransaction(finalized);
  const txHash = TransactionHash.toHexString(hash);
  const res = await client.waitForTransactionFinalization(hash, 120_000);
  const s = res.summary as unknown as { transactionType?: string; rejectReason?: { tag?: string; rejectReason?: number } };
  const rejected = s.transactionType === "failed";
  const links = explorerTx(txHash);
  return {
    txHash,
    explorerUrl: links.ccdexplorer,
    ccdscanUrl: links.ccdscan,
    outcome: rejected ? "rejected" : "success",
    rejectReason: rejected ? JSON.stringify(s.rejectReason, (_k, v) => (typeof v === "bigint" ? v.toString() : v)) : undefined,
    blockHash: res.blockHash.toString(),
  };
}
