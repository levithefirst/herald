import { describe, expect, it } from "vitest";
import { createIdentitySource } from "@/lib/identity";

const ACC = "45GYzCjNUQurQEN8TRmWDjdYhfKJgrusZ6jUGs373NamwjmRh6";

function chain(opts: { creds?: number[]; notFound?: boolean; down?: boolean }) {
  let accountCalls = 0;
  return {
    calls: () => accountCalls,
    c: {
      async getAccountInfo() {
        accountCalls++;
        if (opts.down) throw new Error("14 UNAVAILABLE: connect failed");
        if (opts.notFound) throw new Error("account or block not found. NOT_FOUND");
        return { accountCredentials: Object.fromEntries((opts.creds ?? []).map((ip, i) => [i, { v: 0, value: { type: "initial", contents: { ipIdentity: ip } } }])) };
      },
      async *getIdentityProviders() {
        yield { ipIdentity: 0, ipDescription: { name: "Concordium testnet IP", url: "", description: "" }, ipVerifyKey: "", ipCdiVerifyKey: "" };
        yield { ipIdentity: 1, ipDescription: { name: "Notabene (test)", url: "", description: "" }, ipVerifyKey: "", ipCdiVerifyKey: "" };
      },
    },
  };
}

describe("identity source", () => {
  it("names the Identity Provider and nothing else", async () => {
    const { c } = chain({ creds: [0] });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await createIdentitySource(() => c as any).lookup(ACC);
    expect(r).toEqual({ status: "pass", idpName: "Concordium testnet IP", idpIds: [0], credentialCount: 1 });
  });
  it("fails when the account has no credential or doesn't exist", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((await createIdentitySource(() => chain({ creds: [] }).c as any).lookup(ACC)).status).toBe("fail");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((await createIdentitySource(() => chain({ notFound: true }).c as any).lookup(ACC)).status).toBe("fail");
  });
  it("chain down is a skip and is not cached", async () => {
    const ch = chain({ down: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const src = createIdentitySource(() => ch.c as any);
    expect((await src.lookup(ACC)).status).toBe("skip");
    await src.lookup(ACC);
    expect(ch.calls()).toBe(2);
  });
  it("caches a good answer for 10 minutes", async () => {
    const ch = chain({ creds: [1] });
    let t = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const src = createIdentitySource(() => ch.c as any, () => t);
    await src.lookup(ACC);
    t = 9 * 60_000;
    await src.lookup(ACC);
    expect(ch.calls()).toBe(1);
    t = 11 * 60_000;
    await src.lookup(ACC);
    expect(ch.calls()).toBe(2);
  });
});
