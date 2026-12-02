/** Wires /register to the hosted registry, the card store and the chain (for the registry module's schema). Server only. */
import { ModuleReference } from "@concordium/web-sdk";
import { cardsBaseUrl } from "./card";
import { grpc } from "./chain";
import { registry } from "./registry";
import { cardStore } from "./visitorcards";
import { RegisterError, type RegisterDeps, type SchemaInfo } from "./register";

const schemas = new Map<string, SchemaInfo>();

/** The CIS-8004 module's embedded schema, read once per module version from the chain. */
export async function registrySchema(): Promise<SchemaInfo> {
  const info = (await registry().callTool("contract_info")) as { cis8004_module_ref?: string };
  const ref = info.cis8004_module_ref;
  if (!ref || !/^[0-9a-f]{64}$/i.test(ref)) throw new RegisterError(502, "no_module_ref", "The registry service didn't say which module the registry runs.");
  const hit = schemas.get(ref);
  if (hit) return hit;
  const raw = await grpc().getEmbeddedSchema(ModuleReference.fromHexString(ref));
  if (!raw) throw new RegisterError(502, "no_schema", "The registry module has no embedded schema.");
  const s: SchemaInfo = { buffer: raw.buffer, ...(raw.type === "unversioned" ? { version: raw.version } : {}) };
  schemas.set(ref, s);
  return s;
}

export function registerDeps(req: Request): RegisterDeps {
  return { registry: registry(), store: cardStore(), base: cardsBaseUrl() ?? new URL(req.url).origin, schema: registrySchema };
}
