import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export interface ApiKeyStatus {
  googleMapsConfigured: boolean;
  googleMapsKeyMasked: string;
  updatedAt: string | null;
}

interface SingleRes<T> {
  success: boolean;
  message: string;
  data: T;
}

async function authFetch<T>(input: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await timedFetch(input, { ...init, headers, credentials: 'include' });

  if (res.status === 401 && retry) {
    const refreshed = await apiRefreshToken();
    if (refreshed.success && refreshed.data?.accessToken) {
      setAccessToken(refreshed.data.accessToken);
      return authFetch<T>(input, init, false);
    }
    setAccessToken(null);
    sessionStorage.removeItem('ge_auth_user');
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  return res.json() as Promise<T>;
}

export const apiKeyApi = {
  get: () => authFetch<SingleRes<ApiKeyStatus>>(`${BASE}/admin/api-keys`),
  save: (googleMapsApiKey: string) =>
    authFetch<SingleRes<ApiKeyStatus>>(`${BASE}/admin/api-keys`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ googleMapsApiKey }),
    }),
  test: () =>
    authFetch<SingleRes<{ geocoding: boolean; places: boolean }>>(`${BASE}/admin/api-keys/test`, { method: 'POST' }),
};
