// Authenticated client for /customers routes. Refreshes an expired access token once
// and replays the request.
import { create, isCancel } from "axios";
import { API_BASE_URL, API_TIMEOUT_MS, CATALOG_PLATFORM, ENDPOINTS } from "@/constants/api";
import { STORAGE_KEYS } from "@/constants/commerce";
import { readJSON, writeJSON } from "@/utils/storage";
import { post, toApiError } from "./client";

let memory = null;
let refreshing = null;
let onExpired = () => {};

// Read through storage so a token rotated by another tab is picked up.
export const getTokens = () => readJSON(STORAGE_KEYS.tokens) || memory;

export function setTokens(tokens) {
  memory = tokens ? { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken } : null;
  writeJSON(STORAGE_KEYS.tokens, memory);
}

export const onSessionExpired = (handler) => { onExpired = handler; };

function expire() {
  if (!getTokens()) return;
  setTokens(null);
  onExpired();
}

// Refresh tokens are single-use, so only one refresh may run across all tabs.
const exclusive = (fn) => (navigator.locks ? navigator.locks.request("ssg-refresh", fn) : fn());

function refresh(staleToken) {
  refreshing ||= exclusive(async () => {
    const current = getTokens();
    if (!current || current.accessToken !== staleToken) return;
    const { data } = await post(ENDPOINTS.auth.refresh, { refreshToken: current.refreshToken });
    if (getTokens()?.refreshToken === current.refreshToken) setTokens(data);
  }).finally(() => { refreshing = null; });
  return refreshing;
}

const client = create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: { Accept: "application/json" },
});

client.interceptors.request.use((config) => {
  config.sentToken = getTokens()?.accessToken;
  if (config.sentToken) config.headers.Authorization = `Bearer ${config.sentToken}`;
  config.params = { platform: CATALOG_PLATFORM, ...config.params };
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (isCancel(error)) throw error;
    const { config } = error;
    const apiError = toApiError(error);

    if (apiError.status === 401 && config && !config.retried && getTokens()) {
      config.retried = true;
      try {
        await refresh(config.sentToken);
      } catch (refreshError) {
        if (refreshError.status === 401 || refreshError.status === 403) expire();
        throw refreshError;
      }
      return client(config);
    }
    if (apiError.status === 401 || apiError.code === "ACCOUNT_INACTIVE") expire();
    throw apiError;
  },
);

const data = (promise) => promise.then((res) => res.data.data);

export const customerApi = {
  get: (url, config) => data(client.get(url, config)),
  // Full body, for paginated lists.
  page: (url, config) => client.get(url, config).then((res) => res.data),
  post: (url, body, config) => data(client.post(url, body, config)),
  patch: (url, body, config) => data(client.patch(url, body, config)),
  remove: (url, config) => data(client.delete(url, config)),
};
