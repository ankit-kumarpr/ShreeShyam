import type { AuthUser } from '../types/auth';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    accessToken: string;
    user: AuthUser;
  };
}

interface RefreshResponse {
  success: boolean;
  data?: { accessToken: string };
}

// ── token storage (memory + sessionStorage) ───────────────────────────────────
let _accessToken: string | null = sessionStorage.getItem('ge_access_token');

export const getAccessToken = () => _accessToken;

export const setAccessToken = (token: string | null) => {
  _accessToken = token;
  if (token) sessionStorage.setItem('ge_access_token', token);
  else sessionStorage.removeItem('ge_access_token');
};

// ── API calls ─────────────────────────────────────────────────────────────────

export async function apiLogin(email: string, password: string): Promise<LoginResponse> {
  const res = await timedFetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',           // send/receive httpOnly refresh-token cookie
    body: JSON.stringify({ email, password }),
  });
  return res.json() as Promise<LoginResponse>;
}

export async function apiRefreshToken(): Promise<RefreshResponse> {
  const res = await timedFetch(`${BASE}/auth/refresh-token`, {
    method: 'POST',
    credentials: 'include',
  });
  return res.json() as Promise<RefreshResponse>;
}

export async function apiLogout(accessToken: string): Promise<void> {
  await timedFetch(`${BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => {/* best-effort */ });
}

export async function apiUpdateProfile(
  accessToken: string,
  payload: {
    name?: string;
    email?: string;
    phone?: string;
    currentPassword?: string;
    newPassword?: string;
  },
): Promise<{ success: boolean; message?: string; data?: AuthUser }> {
  const res = await timedFetch(`${BASE}/auth/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return res.json() as Promise<{ success: boolean; message?: string; data?: AuthUser }>;
}

export async function apiGetMe(accessToken: string): Promise<AuthUser | null> {
  const res = await timedFetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'include',
  });
  if (!res.ok) return null;
  const json = await res.json() as { success: boolean; data?: AuthUser };
  return json.data ?? null;
}
