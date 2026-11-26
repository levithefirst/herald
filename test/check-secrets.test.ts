import { describe, expect, it } from "vitest";
import { scanString } from "../scripts/check-secrets";

describe("check:secrets rules", () => {
  it("flags a Concordium wallet export sign key", () => {
    expect(scanString(`"signKey": "${"ab".repeat(32)}"`).length).toBe(1);
  });
  it("flags GitHub tokens", () => {
    expect(scanString("token=ghp_" + "a".repeat(36)).length).toBe(1);
  });
  it("flags a 0x Ethereum private key and a 12-word phrase", () => {
    expect(scanString("PK " + "0x" + "ab".repeat(32)).length).toBe(1); // check-secrets:allow
    expect(scanString(["abandon", "ability", "able", "about", "above", "absent", "absorb", "abstract", "absurd", "abuse", "access", "accident"].join(" ")).length).toBe(1);
  });
  it("leaves ordinary prose and 0x addresses alone", () => {
    expect(scanString("The agent pays from 0x45108612cde210a3f6af973a2b9bc0200ea003fb on Ethereum.")).toEqual([]);
    expect(scanString("I built Herald for Concordium and the idea is pretty simple, honestly.")).toEqual([]);
  });
  it("ignores public tx hashes and addresses", () => {
    expect(scanString(`txHash: "${"cd".repeat(32)}" owner 45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6`)).toEqual([]);
  });
});
