import { extractModelAndProvider } from "#/utils/extract-model-and-provider";

/** UI-only provider key for the "OpenAI Compatible" picker option. */
export const OPENAI_COMPATIBLE_PROVIDER = "openai_compatible";
/** Stored model provider prefix used by LiteLLM for OpenAI-compatible APIs. */
export const OPENAI_COMPATIBLE_BASE_PROVIDER = "openai";

const DEFAULT_OPENAI_BASE_URLS = new Set([
  "https://api.openai.com",
  "https://api.openai.com/v1",
]);

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function isValidHttpUrl(value: string | null | undefined): boolean {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isDefaultOpenAiBaseUrl(
  baseUrl: string | null | undefined,
): boolean {
  const normalized = normalizeBaseUrl(baseUrl ?? "").toLowerCase();
  return DEFAULT_OPENAI_BASE_URLS.has(normalized);
}

/** True when the Base URL points at a custom (non-default OpenAI) endpoint. */
export function isOpenAiCompatibleBaseUrl(
  baseUrl: string | null | undefined,
): boolean {
  if (!isValidHttpUrl(baseUrl)) return false;
  return !isDefaultOpenAiBaseUrl(baseUrl);
}

/** True when the model and Base URL describe an OpenAI-compatible endpoint. */
export function isOpenAiCompatibleConfig(
  model: string | null | undefined,
  baseUrl: string | null | undefined,
): boolean {
  if (!isOpenAiCompatibleBaseUrl(baseUrl)) return false;
  const { provider } = extractModelAndProvider((model ?? "").trim());
  // A bare model name (no `provider/` prefix) on a custom endpoint is an
  // OpenAI-compatible config too; older saves could store it without the
  // prefix.
  return provider === "" || provider === OPENAI_COMPATIBLE_BASE_PROVIDER;
}

/**
 * Add the `openai/` prefix LiteLLM requires when a model saved against a
 * custom OpenAI-compatible endpoint has no provider prefix of its own.
 */
export function withOpenAiCompatibleModelPrefix(model: string): string {
  const trimmed = model.trim();
  if (!trimmed) return trimmed;
  const { provider } = extractModelAndProvider(trimmed);
  return provider ? trimmed : `${OPENAI_COMPATIBLE_BASE_PROVIDER}/${trimmed}`;
}
