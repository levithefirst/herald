import { describe, expect, it } from "vitest";
import { ContractInfoSchema, driftCheck, RegistryClient, RegistryError, CheckBadgeSchema, BadgeJsonSchema } from "@/lib/registry";
import { fixture } from "./helpers";

type Tools = { response: { result: { tools: { name: string; inputSchema: { properties?: Record<string, unknown>; required?: string[] } }[] } } };

describe("tools/list drift check", () => {
  it("the recorded list has all 41 tools and none we depend on drifted", () => {
    const tools = fixture<Tools>("tools-list").response.result.tools;
    const r = driftCheck(tools);
    expect(r.toolCount).toBe(41);
    expect(r.ok).toBe(true);
  });
  it("fails loudly when a tool disappears or its schema changes", () => {
    const tools = fixture<Tools>("tools-list").response.result.tools.filter((t) => t.name !== "check_badge");
    const changed = tools.map((t) => (t.name === "build_register" ? { ...t, inputSchema: { ...t.inputSchema, required: [...(t.inputSchema.required ?? []), "new_arg"] } } : t));
    const r = driftCheck(changed);
    expect(r.ok).toBe(false);
    expect(r.missing).toContain("check_badge");
    expect(r.changed.map((c) => c.tool)).toContain("build_register");
  });
});

describe("schemas parse every recorded response", () => {
  it("contract_info is testnet <12802,0>", () => {
    const c = ContractInfoSchema.parse(fixture<{ response: unknown }>("contract-info").response);
    expect(c.cis8004_contract).toEqual({ index: 12802, subindex: 0 });
    expect(c.cis8_contract).toEqual({ index: 12801, subindex: 0 });
  });
  it("check_badge shapes", () => {
    for (const n of ["valid", "broken-card", "revoked", "not-found"]) {
      expect(() => CheckBadgeSchema.parse(fixture<{ response: unknown }>(`check-badge-${n}`).response)).not.toThrow();
    }
  });
  it("badge JSON", () => {
    expect(BadgeJsonSchema.parse(fixture<{ response: unknown }>("badge-json-valid").response).extension.uri).toContain("concordium-badge/v1");
  });
});

describe("RegistryClient transport", () => {
  it("adds network=testnet to tool calls and unwraps text content", async () => {
    let sent: { params: { arguments: Record<string, unknown> } } | undefined;
    const c = new RegistryClient({
      fetch: (async (_u: string, init: RequestInit) => {
        sent = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: JSON.stringify(fixture<{ response: unknown }>("contract-info").response) }], isError: false } }), {
          headers: { "content-type": "application/json" },
        });
      }) as typeof fetch,
    });
    const info = await c.contractInfo();
    expect(sent?.params.arguments.network).toBe("testnet");
    expect(info.network).toBe("testnet");
  });
  it("retries on 429 honouring Retry-After, then maps {error,message}", async () => {
    let n = 0;
    const c = new RegistryClient({
      maxRetryWaitMs: 5,
      fetch: (async () => {
        n++;
        if (n === 1) return new Response("{}", { status: 429, headers: { "retry-after": "1" } });
        return new Response(JSON.stringify({ error: "not_found", message: "no agent" }), { status: 404 });
      }) as unknown as typeof fetch,
    });
    await expect(c.checkBadge("x")).rejects.toMatchObject({ status: 404, code: "not_found" });
    expect(n).toBe(2);
  });
  it("surfaces tool errors", async () => {
    const c = new RegistryClient({
      fetch: (async () => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: "boom" }], isError: true } }))) as unknown as typeof fetch,
    });
    await expect(c.callTool("contract_info")).rejects.toBeInstanceOf(RegistryError);
  });
});
