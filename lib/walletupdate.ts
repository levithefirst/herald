/**
 * Asks the Concordium Browser Wallet to sign and send one registry update. The wallet shows the visitor the contract,
 * the entrypoint, the decoded parameters and the fee, and the visitor's own account pays it. Browser only (the SDK
 * is loaded on demand, so it stays out of every other page's JavaScript).
 */
import type { WalletTx } from "./registertypes";

export interface SendingWallet {
  sendTransaction(accountAddress: string, type: number, payload: unknown, parameters?: unknown, schema?: unknown, schemaVersion?: number): Promise<string>;
}

export async function sendRegistryUpdate(wallet: SendingWallet, account: string, tx: WalletTx): Promise<string> {
  const { AccountTransactionType, CcdAmount, ContractAddress, Energy, ReceiveName } = await import("@concordium/web-sdk");
  const payload = {
    amount: CcdAmount.zero(),
    address: ContractAddress.create(BigInt(tx.contract.index), BigInt(tx.contract.subindex)),
    receiveName: ReceiveName.fromString(tx.receiveName),
    maxContractExecutionEnergy: Energy.create(tx.maxEnergy),
  };
  return wallet.sendTransaction(account, AccountTransactionType.Update, payload, tx.parameters, { type: "module", value: tx.schema }, tx.schemaVersion);
}
