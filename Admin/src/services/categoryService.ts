import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export interface Category {
  _id: string;
  name: string;
  slug: string;
  image: string | null;
  imagePublicId: string | null;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
  sortOrder: number;
  createdAt: string;
}

export interface SubCategory {
  _id: string;
  name: string;
  slug: string;
  category: { _id: string; name: string; slug: string } | string;
  image: string | null;
  imagePublicId: string | null;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
  sortOrder: number;
  createdAt: string;
}

interface ListRes<T> {
  success: boolean;
  data: T[];
  pagination: { total: number; page: number; pages: number; limit: number };
  message?: string;
}

interface SingleRes<T> {
  success: boolean;
  data: T;
  message?: string;
}

// ── Authenticated fetch with auto-refresh ─────────────────────────────────────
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

// ── Build FormData ─────────────────────────────────────────────────────────────
function buildFD(data: Record<string, string | File | undefined | null>): FormData {
  const fd = new FormData();
  Object.entries(data).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(k, v instanceof File ? v : String(v));
  });
  return fd;
}

// ── Category API ──────────────────────────────────────────────────────────────
export const categoryApi = {
  list: (params?: { search?: string; status?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.status) q.set('status', params.status);
    if (params?.page)   q.set('page',   String(params.page));
    if (params?.limit)  q.set('limit',  String(params.limit));
    return authFetch<ListRes<Category>>(`${BASE}/categories?${q}`);
  },

  getById: (id: string) =>
    authFetch<SingleRes<Category>>(`${BASE}/categories/${id}`),

  create: (data: { name: string; description?: string; status?: string; sortOrder?: number; image?: File | null }) =>
    authFetch<SingleRes<Category>>(`${BASE}/categories`, {
      method: 'POST',
      body: buildFD({ name: data.name, description: data.description ?? '', status: data.status ?? 'ACTIVE', sortOrder: String(data.sortOrder ?? 0), image: data.image ?? undefined }),
    }),

  update: (id: string, data: { name?: string; description?: string; sortOrder?: number; image?: File | null }) =>
    authFetch<SingleRes<Category>>(`${BASE}/categories/${id}`, {
      method: 'PATCH',
      body: buildFD({ name: data.name, description: data.description, sortOrder: data.sortOrder !== undefined ? String(data.sortOrder) : undefined, image: data.image ?? undefined }),
    }),

  changeStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    authFetch<SingleRes<Category>>(`${BASE}/categories/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  delete: (id: string) =>
    authFetch<{ success: boolean; message: string }>(`${BASE}/categories/${id}`, { method: 'DELETE' }),
};

// ── SubCategory API ───────────────────────────────────────────────────────────
export const subCategoryApi = {
  list: (params?: { search?: string; status?: string; category?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.search)   q.set('search',   params.search);
    if (params?.status)   q.set('status',   params.status);
    if (params?.category) q.set('category', params.category);
    if (params?.page)     q.set('page',     String(params.page));
    if (params?.limit)    q.set('limit',    String(params.limit));
    return authFetch<ListRes<SubCategory>>(`${BASE}/categories/sub/list?${q}`);
  },

  byCategory: (categoryId: string) =>
    authFetch<{ success: boolean; data: SubCategory[] }>(`${BASE}/categories/sub/by-category/${categoryId}`),

  create: (data: { name: string; category: string; description?: string; status?: string; sortOrder?: number; image?: File | null }) =>
    authFetch<SingleRes<SubCategory>>(`${BASE}/categories/sub`, {
      method: 'POST',
      body: buildFD({ name: data.name, category: data.category, description: data.description ?? '', status: data.status ?? 'ACTIVE', sortOrder: String(data.sortOrder ?? 0), image: data.image ?? undefined }),
    }),

  update: (id: string, data: { name?: string; category?: string; description?: string; sortOrder?: number; image?: File | null }) =>
    authFetch<SingleRes<SubCategory>>(`${BASE}/categories/sub/${id}`, {
      method: 'PATCH',
      body: buildFD({ name: data.name, category: data.category, description: data.description, sortOrder: data.sortOrder !== undefined ? String(data.sortOrder) : undefined, image: data.image ?? undefined }),
    }),

  changeStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    authFetch<SingleRes<SubCategory>>(`${BASE}/categories/sub/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  delete: (id: string) =>
    authFetch<{ success: boolean; message: string }>(`${BASE}/categories/sub/${id}`, { method: 'DELETE' }),
};
