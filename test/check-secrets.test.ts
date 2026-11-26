import { describe, expect, it } from "vitest";
import { scanString } from "../scripts/check-secrets";

describe("check:secrets rules", () => {
  it("flags a Concordium wallet export sign key", () => {
    expect(scanString(`"signKey": "${"ab".repeat(32)}"`).length).toBe(1);
  });
  it("flags GitHub tokens", () => {
    expect(scanString("token=ghp_" + "a".repeat(36)).length).toBe(1);
  });
  it("ignores public tx hashes and addresses", () => {
    expect(scanString(`txHash: "${"cd".repeat(32)}" owner 45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6`)).toEqual([]);
  });
});
