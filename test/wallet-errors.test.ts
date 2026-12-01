import { describe, expect, it } from "vitest";
import { walletErrorMessage, walletProblem } from "@/lib/walleterrors";

describe("/prove wallet answers (r3(9))", () => {
  it("a locked wallet gets its own message", () => {
    expect(walletProblem(new Error("Wallet is locked"))).toBe("locked");
    expect(walletErrorMessage(new Error("Wallet is locked"))).toBe("The wallet is locked. Unlock it, then press the button again.");
  });
  it("a declined request gets its own message", () => {
    for (const m of ["User rejected the request", "Request denied", "cancelled"]) expect(walletProblem(new Error(m))).toBe("rejected");
    expect(walletErrorMessage("User rejected")).toBe("You declined the request in the wallet, so nothing was shared and nothing was stored.");
  });
  it("no identity, and anything else keeps the wallet's own words", () => {
    expect(walletProblem(new Error("No matching credential found"))).toBe("no_identity");
    expect(walletErrorMessage(new Error("Something odd"))).toBe("Something odd");
  });
});
