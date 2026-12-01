/**
 * Which models the AI agent tries, from env alone. No gateway, no card: each provider is called directly.
 *
 *   HERALD_LLM_PROVIDER  google | openai-compatible | mistral   (the primary provider)
 *   HERALD_LLM_MODEL     e.g. gemini-3.1-flash-lite, qwen2.5:3b, mistral-small-latest
 *   HERALD_LLM_API_KEY   key for the primary provider (optional for a local OpenAI-compatible server such as Ollama)
 *   HERALD_LLM_BASE_URL  only for openai-compatible, e.g. http://127.0.0.1:11434/v1 (Ollama) or Groq / OpenRouter
 *   HERALD_LLM_LABEL     what the page shows, e.g. "Gemini 3.1 Flash-Lite (Google AI Studio free tier)"
 *   HERALD_LLM_ORDER     comma list of providers to try, e.g. google,mistral (default: the primary, then mistral)
 *   HERALD_LLM_FALLBACK_MODEL  google only: model for the summary call when the main one is busy (default gemini-flash-lite-latest)
 *   MISTRAL_API_KEY / MISTRAL_MODEL   Mistral as a second option when it isn't the primary
 *
 * Google uses the native API (@ai-sdk/google), which carries Gemini's thought signatures between turns; the
 * OpenAI-compatible endpoint fails on the second tool turn without them.
 */
import { createMistral } from "@ai-sdk/mistral";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { ProviderOption } from "./llmagent";

export type ProviderId = "google" | "openai-compatible" | "mistral";
const KNOWN: ProviderId[] = ["google", "openai-compatible", "mistral"];

export function providersFromEnv(env: Record<string, string | undefined> = process.env, f?: typeof fetch): { providers: ProviderOption[]; noProviderReason?: string } {
  const primary = (env.HERALD_LLM_PROVIDER || "").trim() as ProviderId | "";
  const order = (env.HERALD_LLM_ORDER ? env.HERALD_LLM_ORDER.split(",").map((s) => s.trim()) : [primary, "mistral"]).filter((p): p is ProviderId => KNOWN.includes(p as ProviderId));
  const seen = new Set<string>();
  const providers: ProviderOption[] = [];
  const fx = f ? { fetch: f } : {};
  for (const id of order) {
    if (seen.has(id)) continue;
    seen.add(id);
    const usePrimary = id === primary;
    const model = usePrimary ? env.HERALD_LLM_MODEL : undefined;
    const label = (m: string, fallback: string) => (usePrimary && env.HERALD_LLM_LABEL ? env.HERALD_LLM_LABEL : `${fallback} · ${m}`);
    if (id === "google" && usePrimary && env.HERALD_LLM_API_KEY) {
      const m = model || "gemini-3.1-flash-lite";
      const g = createGoogleGenerativeAI({ apiKey: env.HERALD_LLM_API_KEY, ...fx });
      // A second Gemini model for the summary call only, when the main one is busy. Only the model name is in env.
      const fb = (env.HERALD_LLM_FALLBACK_MODEL || "gemini-flash-lite-latest").trim();
      providers.push({ label: label(m, "Gemini"), model: g(m), ...(fb && fb !== m ? { summaryFallback: { label: `Gemini · ${fb}`, model: g(fb) } } : {}) });
    } else if (id === "openai-compatible" && usePrimary && env.HERALD_LLM_BASE_URL) {
      const m = model || "qwen2.5:3b";
      providers.push({
        label: label(m, "OpenAI-compatible"),
        model: createOpenAICompatible({ name: "herald-llm", baseURL: env.HERALD_LLM_BASE_URL, ...(env.HERALD_LLM_API_KEY ? { apiKey: env.HERALD_LLM_API_KEY } : {}), ...fx }).chatModel(m),
      });
    } else if (id === "mistral") {
      const key = usePrimary ? env.HERALD_LLM_API_KEY || env.MISTRAL_API_KEY : env.MISTRAL_API_KEY;
      if (!key) continue;
      const m = (usePrimary ? model : undefined) || env.MISTRAL_MODEL || "mistral-small-latest";
      providers.push({ label: label(m, "Mistral"), model: createMistral({ apiKey: key, ...fx })(m) });
    }
  }
  return providers.length ? { providers } : { providers, noProviderReason: "live model unavailable (no model is configured on this deployment)" };
}
