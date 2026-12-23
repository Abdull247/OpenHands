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
  const { provider } = extractModelAndProvider(model ?? "");
  return (
    provider === OPENAI_COMPATIBLE_BASE_PROVIDER &&
    isOpenAiCompatibleBaseUrl(baseUrl)
  );
}
