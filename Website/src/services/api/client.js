// Single axios instance for every backend call, on the server and in the browser.
import { create, isCancel } from "axios";
import { API_BASE_URL, API_TIMEOUT_MS } from "@/constants/api";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "", fieldErrors = {}, data = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.data = data;
  }
}

export function toApiError(error) {
  if (error instanceof ApiError) return error;
  const { response } = error;
  if (!response) {
    const timedOut = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
    return new ApiError(
      timedOut ? "The server took too long to respond. Please try again." : "Unable to reach the server. Check your connection.",
      { code: timedOut ? "TIMEOUT" : "NETWORK_ERROR" },
    );
  }
  const body = response.data || {};
  const errors = Array.isArray(body.errors) ? body.errors : [];
  return new ApiError(errors[0]?.message || body.message || "Something went wrong. Please try again.", {
    status: response.status,
    code: body.code || "",
    data: body.data ?? null,
    fieldErrors: Object.fromEntries(errors.map((e) => [e.field || e.path, e.message || e.msg])),
  });
}

export const apiClient = create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { Accept: "application/json" },
});

apiClient.interceptors.request.use((config) => {
  if (!API_BASE_URL) throw new ApiError("NEXT_PUBLIC_API_URL is not configured.", { code: "CONFIG_ERROR" });
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(isCancel(error) ? error : toApiError(error)),
);

const inflight = new Map();
const cache = new Map();
const MAX_CACHE_ENTRIES = 100;

const requestKey = (url, params = {}) =>
  `${url}?${Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&")}`;

export function clearApiCache(prefix = "") {
  for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
}

// Returns the full response body ({ success, data, pagination, ... }).
// Identical concurrent GETs share one request. `ttl` (ms) also keeps the result in memory.
// Requests with an AbortSignal are never shared, so one caller can't cancel another.
// On the server, caching and deduplication belong to "use cache" instead.
export function get(url, { params, ttl = 0, ...config } = {}) {
  const send = () => apiClient.get(url, { params, ...config }).then((res) => res.data);
  if (config.signal || typeof window === "undefined") return send();

  const key = requestKey(url, params);
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return Promise.resolve(hit.body);
  if (inflight.has(key)) return inflight.get(key);

  const pending = send()
    .then((body) => {
      if (ttl > 0) {
        if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
        cache.set(key, { body, expiresAt: Date.now() + ttl });
      }
      return body;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, pending);
  return pending;
}

export const post = (url, body, config) => apiClient.post(url, body, config).then((res) => res.data);
export const patch = (url, body, config) => apiClient.patch(url, body, config).then((res) => res.data);
export const remove = (url, config) => apiClient.delete(url, config).then((res) => res.data);

export { isCancel };
