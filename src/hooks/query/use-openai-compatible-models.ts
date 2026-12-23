import { useQuery } from "@tanstack/react-query";
import {
  isValidHttpUrl,
  normalizeBaseUrl,
} from "#/constants/openai-compatible";
import { useDebounce } from "#/hooks/use-debounce";

export const OPENAI_COMPATIBLE_MODELS_STALE_TIME = 1000 * 60 * 5;
const OPENAI_COMPATIBLE_MODELS_GC_TIME = 1000 * 60 * 15;
const OPENAI_COMPATIBLE_MODELS_DEBOUNCE_MS = 400;

export function buildOpenAiCompatibleModelsUrl(baseUrl: string): string {
  return `${normalizeBaseUrl(baseUrl)}/models`;
}

/** Same-origin path on the Canvas web server that proxies `GET /models`. */
export const OPENAI_COMPATIBLE_MODELS_PROXY_PATH = "/openai-models-proxy";

export function buildOpenAiCompatibleModelsProxyUrl(baseUrl: string): string {
  return `${OPENAI_COMPATIBLE_MODELS_PROXY_PATH}?base_url=${encodeURIComponent(
    normalizeBaseUrl(baseUrl),
  )}`;
}

function buildModelsFetchInit(apiKey: string, signal?: AbortSignal) {
  const headers: Record<string, string> = { Accept: "application/json" };
  const trimmedKey = apiKey.trim();
  if (trimmedKey) {
    headers.Authorization = `Bearer ${trimmedKey}`;
  }
  return { method: "GET", headers, signal } as const;
}

async function requestModels(
  url: string,
  apiKey: string,
  signal?: AbortSignal,
): Promise<Response> {
  return fetch(url, buildModelsFetchInit(apiKey, signal));
}

/**
 * Ask the Canvas web server to fetch `<baseUrl>/models`. Browsers block that
 * cross-origin request when the provider sends no CORS headers (local Ollama /
 * LM Studio and several hosted APIs). Returns null when this deployment has no
 * such proxy (e.g. the hosted cloud build), so the caller fetches directly.
 */
async function fetchModelsThroughProxy(
  baseUrl: string,
  apiKey: string,
  signal?: AbortSignal,
): Promise<Response | null> {
  if (typeof window === "undefined") return null;
  try {
    const response = await requestModels(
      buildOpenAiCompatibleModelsProxyUrl(baseUrl),
      apiKey,
      signal,
    );
    return response.headers.get("X-OpenAi-Models-Proxy") === "1"
      ? response
      : null;
  } catch {
    return null;
  }
}

function readErrorMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const error = record.error;
  if (typeof error === "string" && error.trim()) return error.trim();
  if (error && typeof error === "object") {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  const detail = record.detail;
  if (typeof detail === "string" && detail.trim()) return detail.trim();
  return null;
}

/** Fetch model names from an OpenAI-compatible `GET <baseUrl>/models` endpoint. */
export async function fetchOpenAiCompatibleModels({
  baseUrl,
  apiKey,
  signal,
}: {
  baseUrl: string;
  apiKey: string;
  signal?: AbortSignal;
}): Promise<string[]> {
  const response =
    (await fetchModelsThroughProxy(baseUrl, apiKey, signal)) ??
    (await requestModels(
      buildOpenAiCompatibleModelsUrl(baseUrl),
      apiKey,
      signal,
    ));

  if (!response.ok) {
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const detail = readErrorMessage(body);
    throw new Error(
      detail ? `HTTP ${response.status}: ${detail}` : `HTTP ${response.status}`,
    );
  }

  const payload: unknown = await response.json();
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object"
      ? (() => {
          const record = payload as Record<string, unknown>;
          if (Array.isArray(record.data)) return record.data;
          if (Array.isArray(record.models)) return record.models;
          return [];
        })()
      : [];

  const names = rawList
    .map((item) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      if (typeof record.id === "string") return record.id;
      if (typeof record.name === "string") return record.name;
      return null;
    })
    .filter(
      (name): name is string =>
        typeof name === "string" && name.trim().length > 0,
    );

  return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b));
}

export const useOpenAiCompatibleModels = ({
  baseUrl,
  apiKey,
  enabled,
}: {
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}) => {
  const debouncedBaseUrl = useDebounce(
    baseUrl.trim(),
    OPENAI_COMPATIBLE_MODELS_DEBOUNCE_MS,
  );
  const debouncedApiKey = useDebounce(
    apiKey.trim(),
    OPENAI_COMPATIBLE_MODELS_DEBOUNCE_MS,
  );
  const isReady = enabled && isValidHttpUrl(debouncedBaseUrl);

  return useQuery({
    queryKey: [
      "config",
      "openai-compatible-models",
      debouncedBaseUrl,
      debouncedApiKey,
    ],
    queryFn: ({ signal }) =>
      fetchOpenAiCompatibleModels({
        baseUrl: debouncedBaseUrl,
        apiKey: debouncedApiKey,
        signal,
      }),
    enabled: isReady,
    staleTime: OPENAI_COMPATIBLE_MODELS_STALE_TIME,
    gcTime: OPENAI_COMPATIBLE_MODELS_GC_TIME,
    retry: false,
  });
};
