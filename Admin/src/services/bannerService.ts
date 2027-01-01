import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export type BannerType = 'WEBSITE' | 'APPLICATION' | 'PROMOTION' | 'CATEGORY';

export interface Banner {
  _id: string;
  image: string;
  imagePublicId: string | null;
  type: BannerType;
  categories?: { _id: string; name: string }[];
  status: 'ACTIVE' | 'INACTIVE';
  sortOrder: number;
  createdAt: string;
}

interface ListRes {
  success: boolean;
  data: Banner[];
  pagination: { total: number; page: number; pages: number; limit: number };
  message?: string;
}

interface SingleRes {
  success: boolean;
  data: Banner;
  message?: string;
}

async function authFetch<T>(input: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await timedFetch(input, { ...init, headers, credentials: 'include' });

  if (res.status === 401 && retry) {
    const r = await apiRefreshToken();
    if (r.success && r.data?.accessToken) {
      setAccessToken(r.data.accessToken);
      return authFetch<T>(input, init, false);
    }
    setAccessToken(null);
    sessionStorage.removeItem('ge_auth_user');
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  return res.json() as Promise<T>;
}

function buildFD(data: Record<string, string | File | undefined | null>): FormData {
  const fd = new FormData();
  Object.entries(data).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(k, v instanceof File ? v : String(v));
  });
  return fd;
}

export const bannerApi = {
  list: (params?: { type?: BannerType; status?: string; category?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.type)   q.set('type',   params.type);
    if (params?.category) q.set('category', params.category);
    if (params?.status) q.set('status', params.status);
    if (params?.page)   q.set('page',   String(params.page));
    if (params?.limit)  q.set('limit',  String(params.limit));
    return authFetch<ListRes>(`${BASE}/banners?${q}`);
  },

  create: (data: { type: BannerType; status?: string; sortOrder?: number; categories?: string[]; image: File }) =>
    authFetch<SingleRes>(`${BASE}/banners`, {
      method: 'POST',
      body: buildFD({
        type: data.type,
        categories: data.categories ? JSON.stringify(data.categories) : undefined,
        status: data.status ?? 'ACTIVE',
        sortOrder: String(data.sortOrder ?? 0),
        image: data.image,
      }),
    }),

  update: (id: string, data: { type?: BannerType; sortOrder?: number; categories?: string[]; image?: File | null }) =>
    authFetch<SingleRes>(`${BASE}/banners/${id}`, {
      method: 'PATCH',
      body: buildFD({
        type: data.type,
        categories: data.categories ? JSON.stringify(data.categories) : undefined,
        sortOrder: data.sortOrder !== undefined ? String(data.sortOrder) : undefined,
        image: data.image ?? undefined,
      }),
    }),

  changeStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    authFetch<SingleRes>(`${BASE}/banners/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  delete: (id: string) =>
    authFetch<{ success: boolean; message: string }>(`${BASE}/banners/${id}`, { method: 'DELETE' }),
};
