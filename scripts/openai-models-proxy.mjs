// Same-origin proxy for the OpenAI Compatible provider's model list.
//
// Browsers block a direct `GET <baseUrl>/models` request when the provider does
// not send CORS headers (common for local servers such as Ollama/LM Studio and
// for several hosted APIs). The Canvas web servers (ingress and static server)
// run on the user's machine next to the agent-server, so they can fetch the
// list without CORS and return it on the same origin as the page.
//
// Request:  GET /openai-models-proxy?base_url=<encoded base URL>
//           Authorization: Bearer <provider API key> (optional)
// Response: the upstream status + JSON body, with `X-OpenAi-Models-Proxy: 1`.

const PROXY_PATH = "/openai-models-proxy";
const UPSTREAM_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 5 * 1024 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-OpenAi-Models-Proxy": "1",
  });
  res.end(JSON.stringify(body));
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Handle a model-list proxy request. Returns true when it owns the request.
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
export function handleOpenAiModelsProxy(req, res) {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname !== PROXY_PATH) return false;

  if (req.method !== "GET") {
    res.setHeader("X-OpenAi-Models-Proxy", "1");
    sendJson(res, 405, { error: { message: "Method not allowed" } });
    return true;
  }

  const rawBaseUrl = (url.searchParams.get("base_url") ?? "").trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  if (!isHttpUrl(baseUrl)) {
    sendJson(res, 400, { error: { message: "Invalid base_url" } });
    return true;
  }

  const headers = { Accept: "application/json" };
  const authorization = req.headers.authorization;
  if (typeof authorization === "string" && authorization.trim()) {
    headers.Authorization = authorization.trim();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  fetch(`${baseUrl}/models`, { method: "GET", headers, signal: controller.signal })
    .then(async (upstream) => {
      const text = await upstream.text();
      if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
        sendJson(res, 502, { error: { message: "Model list response too large" } });
        return;
      }
      res.writeHead(upstream.status, {
        "Content-Type":
          upstream.headers.get("content-type") ??
          "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-OpenAi-Models-Proxy": "1",
      });
      res.end(text);
    })
    .catch((error) => {
      const message =
        error?.name === "AbortError"
          ? "Request timed out"
          : (error?.cause?.message ?? error?.message ?? "Request failed");
      sendJson(res, 502, { error: { message } });
    })
    .finally(() => clearTimeout(timer));

  return true;
}
