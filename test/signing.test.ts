import { describe, expect, it } from "vitest";
import { AccountAddress, buildBasicAccountSigner, SequenceNumber, Transaction } from "@concordium/web-sdk";
import { randomBytes } from "node:crypto";
import { buildUpdate, summarize } from "@/lib/signing";
import { BuilderSchema } from "@/lib/registry";

const REGISTER = BuilderSchema.parse({
  network: "testnet",
  contract_address: { index: 12802, subindex: 0 },
  receive_name: "CIS-8004.register",
  parameter_hex: "012300000068747470733a2f2f6578616d706c652e636f6d2f63617264732f782d76312e6a736f6e01a509fd5747bc6385d38b03c74e0c9bacf401ab1851f1086635f6f00ec6f9cc110000000000",
  suggested_energy: 30000,
  sender: "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6",
});

describe("sign-and-send building blocks", () => {
  it("summarizes a recorded build_register payload without a key", () => {
    expect(summarize(REGISTER)).toMatchObject({ contract: "<12802,0>", entrypoint: "register", maxEnergy: 30000, parameterBytes: 78 });
  });
  it("refuses mainnet payloads and other contracts", () => {
    expect(() => summarize({ ...REGISTER, network: "mainnet" })).toThrow(/testnet/);
    expect(() => summarize({ ...REGISTER, contract_address: { index: 10082, subindex: 0 } })).toThrow(/not the testnet registry/);
  });
  it("builds and signs an Update tx with a throwaway key (never sent)", async () => {
    const sender = AccountAddress.fromBase58(REGISTER.sender!);
    const tx = buildUpdate(REGISTER, sender, SequenceNumber.create(7));
    const signer = buildBasicAccountSigner(randomBytes(32).toString("hex"));
    const fin = await Transaction.signAndFinalize(tx, signer);
    const hash = Buffer.from(Transaction.getAccountTransactionHash(fin)).toString("hex");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
