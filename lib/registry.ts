/**
 * Client for the hosted Concordium Agent Registry (MCP JSON-RPC + REST twins).
 * Every response is parsed with zod. Unknown fields pass through so a new field
 * on the live service never breaks the door, while a missing field we rely on fails loudly.
 */
import { z } from "zod";

export const DEFAULT_MCP_URL = "https://agent-registry-mcp.concordium.com/mcp";
export const DEFAULT_REST_URL = "https://agent-registry-mcp.concordium.com";

type FetchLike = typeof fetch;

export class RegistryError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly code: string,
  ) {
    super(message);
    this.name = "RegistryError";
  }
}

// ---------- Schemas (shapes recorded from the live testnet service, 26 Nov 2026) ----------

export const IssueSchema = z
  .object({
    severity: z.string(),
    field: z.string().optional(),
    message: z.string(),
    expected: z.unknown().optional(),
    actual: z.unknown().optional(),
  })
  .passthrough();

export const CheckBadgeSchema = z
  .object({
    token_id: z.union([z.number(), z.string()]).optional(),
    token_address: z.string().optional(),
    agent_uri: z.string().nullable().optional(),
    http_status: z.number().nullable().optional(),
    card_sha256: z.string().nullable().optional(),
    on_chain: z
      .object({
        owner_account: z.string(),
        status: z.string(),
        agent_uri: z.string().nullable().optional(),
        metadata_hash_hex: z.string().nullable().optional(),
      })
      .passthrough()
      .nullable()
      .optional(),
    checks: z.record(z.string(), z.unknown()).default({}),
    badge_valid: z.boolean(),
    issues: z.array(IssueSchema).default([]),
    network: z.string().optional(),
    expected: z.unknown().optional(),
  })
  .passthrough();
export type CheckBadge = z.infer<typeof CheckBadgeSchema>;

export const VerifyCardSchema = z
  .object({
    network: z.string(),
    token_id: z.union([z.number(), z.string()]),
    on_chain_uri: z.string().nullable(),
    on_chain_hash_hex: z.string().nullable(),
    fetched: z
      .object({ http_status: z.number().nullable(), byte_length: z.number().optional(), sha256_hex: z.string().nullable() })
      .passthrough()
      .nullable(),
    match: z.boolean(),
  })
  .passthrough();

export const BadgeJsonSchema = z
  .object({
    network: z.string(),
    token_address: z.string(),
    token_id: z.union([z.number(), z.string()]),
    status: z.string(),
    owner_account: z.string(),
    agent_wallet: z.string().nullable().optional(),
    agent_uri: z.string().nullable().optional(),
    extension: z.object({ uri: z.string(), params: z.record(z.string(), z.unknown()) }).passthrough(),
    registrations_entry: z.object({ agentId: z.union([z.number(), z.string()]), agentRegistry: z.string() }).passthrough(),
  })
  .passthrough();

export const ContractInfoSchema = z
  .object({
    network: z.string(),
    cis8004_contract: z.object({ index: z.number(), subindex: z.number() }),
    cis8_contract: z.object({ index: z.number(), subindex: z.number() }),
    explorer_base: z.string(),
    supported_standards: z.array(z.string()),
  })
  .passthrough();
export type ContractInfo = z.infer<typeof ContractInfoSchema>;

export const AgentWalletSchema = z.object({ agent_wallet: z.string().nullable() }).passthrough();

export const ExternalKeySchema = z.object({ namespace: z.string(), key_type: z.string(), public_key_hex: z.string() });
export const ExternalReferenceSchema = z
  .object({ contract_address: z.object({ index: z.number(), subindex: z.number() }), kind: z.string(), key: ExternalKeySchema.optional() })
  .passthrough();
export type ExternalReference = z.infer<typeof ExternalReferenceSchema>;

export const AgentRecordSchema = z
  .object({
    token_id: z.union([z.string(), z.number()]),
    owner_account: z.string(),
    agent_wallet: z.string().nullable().optional(),
    status: z.string(),
    external_reference: ExternalReferenceSchema.nullable().optional(),
  })
  .passthrough();

export const Cis8RegistrationSchema = z
  .object({ owner: z.string(), external_key: ExternalKeySchema, proof_scheme: z.string().optional(), status: z.string(), metadata: z.array(z.unknown()).optional() })
  .passthrough();
export type Cis8Registration = z.infer<typeof Cis8RegistrationSchema>;

export const NetworkStatusSchema = z
  .object({ network: z.string(), latest_block_height: z.number(), latest_block_hash: z.string() })
  .passthrough();

export const BuilderSchema = z
  .object({
    network: z.string(),
    contract_address: z.object({ index: z.number(), subindex: z.number() }),
    receive_name: z.string(),
    parameter_hex: z.string().regex(/^[0-9a-f]*$/i),
    parameter_json: z.unknown().optional(),
    suggested_energy: z.number().int().positive(),
    sender: z.string().optional(),
  })
  .passthrough();
export type BuilderOutput = z.infer<typeof BuilderSchema>;

export const AgentCardBuildSchema = z
  .object({
    network: z.string(),
    agent_card_json: z.string(),
    metadata_hash_hex: z.string(),
    token_address: z.string().nullable(),
    agent_uri: z.string(),
  })
  .passthrough();

const ToolSchema = z.object({
  name: z.string(),
  inputSchema: z.object({ properties: z.record(z.string(), z.unknown()).optional(), required: z.array(z.string()).optional() }).passthrough(),
});

// ---------- Tools Herald depends on, with the required inputs we rely on ----------

export const REQUIRED_TOOLS: Record<string, string[]> = {
  check_badge: ["id"],
  verify_agent_card: ["token_id"],
  get_badge_json: ["token_address"],
  get_agent_wallet: ["token_id"],
  contract_info: [],
  network_status: [],
  agent_by_token_address: ["token_address"],
  agent_of: ["token_id"],
  owner_of_key: ["external_key"],
  build_cis8_canonical_bytes: ["network", "concordium_account", "external_namespace", "external_key_namespace", "external_key_type", "external_public_key_hex", "proof_scheme"],
  build_cis8_register: ["network", "external_key", "proof", "sender"],
  build_set_external_reference: ["network", "token_id", "sender"],
  build_agent_card: ["network", "name", "description", "agent_uri", "owner_account"],
  build_agent_badge: ["network", "owner_account"],
  build_register: ["network", "sender"],
  build_set_agent_uri: ["network", "token_id"],
  set_agent_wallet_canonical_bytes: ["network", "token_id", "new_wallet", "deadline_unix_ms"],
  build_set_agent_wallet: ["network", "token_id", "new_wallet", "deadline_unix_ms", "signature_hex", "sender"],
  build_revoke: ["network", "token_id", "sender"],
  token_address: ["contract_index", "token_id"],
};

export interface DriftReport {
  ok: boolean;
  toolCount: number;
  missing: string[];
  changed: { tool: string; expectedRequired: string[]; actualRequired: string[] }[];
}

export function driftCheck(tools: z.infer<typeof ToolSchema>[]): DriftReport {
  const byName = new Map(tools.map((t) => [t.name, t]));
  const missing: string[] = [];
  const changed: DriftReport["changed"] = [];
  for (const [name, req] of Object.entries(REQUIRED_TOOLS)) {
    const t = byName.get(name);
    if (!t) {
      missing.push(name);
      continue;
    }
    const actual = [...(t.inputSchema.required ?? [])].sort();
    const props = Object.keys(t.inputSchema.properties ?? {});
    const expected = [...req].sort();
    // Fail if a required input we rely on disappeared, or a new required input appeared.
    const lost = expected.filter((r) => !props.includes(r));
    const added = actual.filter((r) => !expected.includes(r));
    if (lost.length || added.length) changed.push({ tool: name, expectedRequired: expected, actualRequired: actual });
  }
  return { ok: !missing.length && !changed.length, toolCount: tools.length, missing, changed };
}

// ---------- Client ----------

export interface RegistryClientOptions {
  mcpUrl?: string;
  restUrl?: string;
  fetch?: FetchLike;
  /** "mainnet" only for read-only lookups (r3(11) mainnet badge check); the door's paid path is testnet. */
  network?: "testnet" | "mainnet";
  /** Max wait honoured for a 429 Retry-After, in ms. */
  maxRetryWaitMs?: number;
  timeoutMs?: number;
}

export class RegistryClient {
  private readonly mcpUrl: string;
  private readonly restUrl: string;
  private readonly fetchFn: FetchLike;
  private readonly network: "testnet" | "mainnet";
  private readonly maxRetryWaitMs: number;
  private readonly timeoutMs: number;
  private rpcId = 0;

  constructor(opts: RegistryClientOptions = {}) {
    this.mcpUrl = opts.mcpUrl ?? DEFAULT_MCP_URL;
    this.network = opts.network ?? "testnet";
    this.restUrl = (opts.restUrl ?? DEFAULT_REST_URL).replace(/\/$/, "");
    this.fetchFn = opts.fetch ?? fetch;
    this.maxRetryWaitMs = opts.maxRetryWaitMs ?? 5000;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  private async fetchWithRetry(url: string, init: RequestInit, attempt = 0): Promise<Response> {
    const res = await this.fetchFn(url, { ...init, signal: AbortSignal.timeout(this.timeoutMs) });
    if (res.status === 429 && attempt < 2) {
      const ra = Number(res.headers.get("retry-after") ?? "1");
      const waitMs = Math.min(Number.isFinite(ra) ? ra * 1000 : 1000, this.maxRetryWaitMs);
      await new Promise((r) => setTimeout(r, waitMs));
      return this.fetchWithRetry(url, init, attempt + 1);
    }
    return res;
  }

  /** Raw MCP tools/call. Adds this client's network unless the tool takes no network argument. */
  async callTool(name: string, args: Record<string, unknown> = {}, opts: { withNetwork?: boolean } = {}): Promise<unknown> {
    const withNetwork = opts.withNetwork ?? !["parse_token_address", "token_address"].includes(name);
    const body = {
      jsonrpc: "2.0",
      id: ++this.rpcId,
      method: "tools/call",
      params: { name, arguments: withNetwork ? { ...args, network: this.network } : args },
    };
    const res = await this.fetchWithRetry(this.mcpUrl, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new RegistryError(`registry MCP answered HTTP ${res.status}`, res.status, "http");
    const json = await parseRpcBody(res);
    if (json.error) throw new RegistryError(`registry MCP error: ${json.error.message ?? "unknown"}`, null, "rpc");
    const result = json.result as { content?: { type: string; text: string }[]; isError?: boolean } | undefined;
    const text = result?.content?.find((c) => c.type === "text")?.text ?? "";
    if (result?.isError) throw new RegistryError(`${name}: ${text.slice(0, 300)}`, null, "tool");
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  async listTools() {
    const res = await this.fetchWithRetry(this.mcpUrl, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++this.rpcId, method: "tools/list" }),
    });
    if (!res.ok) throw new RegistryError(`tools/list answered HTTP ${res.status}`, res.status, "http");
    const json = await parseRpcBody(res);
    return z.object({ tools: z.array(ToolSchema) }).parse(json.result).tools;
  }

  /** REST GET. Maps the service's JSON error shape `{error, message}` onto RegistryError. */
  async rest(path: string): Promise<{ status: number; body: unknown }> {
    const res = await this.fetchWithRetry(`${this.restUrl}${path}`, { headers: { accept: "application/json" } });
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      /* keep text */
    }
    if (!res.ok) {
      const b = body as { error?: string; message?: string };
      throw new RegistryError(b?.message ?? `HTTP ${res.status}`, res.status, b?.error ?? "http");
    }
    return { status: res.status, body };
  }

  async checkBadge(id: string): Promise<CheckBadge> {
    const { body } = await this.rest(`/v1/check-badge/${encodeURIComponent(id)}`);
    return CheckBadgeSchema.parse(body);
  }

  async verifyAgentCard(badge: string) {
    const { body } = await this.rest(`/v1/verify-agent-card/${encodeURIComponent(badge)}`);
    return VerifyCardSchema.parse(body);
  }

  async getBadgeJson(badge: string) {
    const { body } = await this.rest(`/v1/get-badge-JSON/${encodeURIComponent(badge)}`);
    return BadgeJsonSchema.parse(body);
  }

  async getAgentWallet(tokenId: string | number) {
    return AgentWalletSchema.parse(await this.callTool("get_agent_wallet", { token_id: String(tokenId) }));
  }

  /** The tx hash of the agent's Revoked event, from agent_history, or null. */
  async revokeTx(tokenId: string | number): Promise<string | null> {
    const r = (await this.callTool("agent_history", { token_id: String(tokenId), limit: 50 })) as { events?: { event_name?: string; tx_hash?: string }[] };
    return r.events?.filter((e) => e.event_name === "Revoked").at(-1)?.tx_hash ?? null;
  }

  async agentOf(tokenId: string | number) {
    const r = await this.callTool("agent_of", { token_id: String(tokenId) });
    return r === null || r === "null" ? null : AgentRecordSchema.parse(r);
  }

  /** CIS-8: the active registration of an external key, or null. */
  async ownerOfKey(key: z.infer<typeof ExternalKeySchema>): Promise<Cis8Registration | null> {
    const r = await this.callTool("owner_of_key", { external_key: key });
    return r === null || r === "null" ? null : Cis8RegistrationSchema.parse(r);
  }

  async contractInfo(): Promise<ContractInfo> {
    return ContractInfoSchema.parse(await this.callTool("contract_info"));
  }

  async networkStatus() {
    return NetworkStatusSchema.parse(await this.callTool("network_status"));
  }

  async healthz(): Promise<boolean> {
    const res = await this.fetchWithRetry(`${this.restUrl}/healthz`, {});
    return res.ok;
  }

  async build(tool: string, args: Record<string, unknown>): Promise<BuilderOutput> {
    return BuilderSchema.parse(await this.callTool(tool, args));
  }
}

async function parseRpcBody(res: Response): Promise<{ result?: unknown; error?: { message?: string } }> {
  const ct = res.headers.get("content-type") ?? "";
  const text = await res.text();
  if (ct.includes("text/event-stream")) {
    // Streamable HTTP: take the last `data:` line carrying a JSON-RPC message.
    const data = text
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean)
      .pop();
    return JSON.parse(data ?? "{}");
  }
  return JSON.parse(text);
}

let shared: RegistryClient | undefined;
export function registry(): RegistryClient {
  shared ??= new RegistryClient({
    mcpUrl: process.env.REGISTRY_MCP_URL || undefined,
    restUrl: process.env.REGISTRY_REST_URL || undefined,
  });
  return shared;
}
