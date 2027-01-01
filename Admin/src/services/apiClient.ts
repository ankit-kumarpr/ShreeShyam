/**
 * Central API client — attaches Bearer token automatically,
 * and handles 401 → token refresh → retry once.
 */
import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';
import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: Method;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>) {
  const url = new URL(`${BASE}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    });
  }
  return url.toString();
}

async function request<T>(path: string, opts: RequestOptions = {}, retry = true): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await timedFetch(buildUrl(path, opts.params), {
    method: opts.method ?? 'GET',
    headers,
    credentials: 'include',
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  // 401 → try refresh once then retry
  if (res.status === 401 && retry) {
    const refreshed = await apiRefreshToken();
    if (refreshed.success && refreshed.data?.accessToken) {
      setAccessToken(refreshed.data.accessToken);
      return request<T>(path, opts, false);
    }
    // Refresh failed → force logout by clearing token
    setAccessToken(null);
    sessionStorage.removeItem('ge_auth_user');
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  const json = await res.json() as T;
  return json;
}

export const api = {
  get:    <T>(path: string, params?: RequestOptions['params']) =>
            request<T>(path, { method: 'GET', params }),
  post:   <T>(path: string, body: unknown) =>
            request<T>(path, { method: 'POST', body }),
  patch:  <T>(path: string, body: unknown) =>
            request<T>(path, { method: 'PATCH', body }),
  put:    <T>(path: string, body: unknown) =>
            request<T>(path, { method: 'PUT', body }),
  delete: <T>(path: string) =>
            request<T>(path, { method: 'DELETE' }),
};
