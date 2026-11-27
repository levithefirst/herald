/** Builds the list of models to try from env. No gateway, no card: each provider is called directly. */
import { createMistral } from "@ai-sdk/mistral";
import type { ProviderOption } from "./llmagent";

export function providersFromEnv(env: Record<string, string | undefined> = process.env, f?: typeof fetch): { providers: ProviderOption[]; noProviderReason?: string } {
  const providers: ProviderOption[] = [];
  if (env.MISTRAL_API_KEY) {
    const model = env.MISTRAL_MODEL || "mistral-small-latest";
    providers.push({ label: `Mistral · ${model}`, model: createMistral({ apiKey: env.MISTRAL_API_KEY, ...(f ? { fetch: f } : {}) })(model) });
  }
  return providers.length ? { providers } : { providers, noProviderReason: "live model unavailable (no model is configured on this deployment)" };
}
