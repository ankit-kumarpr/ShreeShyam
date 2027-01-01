import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export type CouponDiscountType = 'PERCENT' | 'FIXED';
export type CouponStatus = 'ACTIVE' | 'INACTIVE';

export interface Coupon {
  _id: string;
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number;
  startDate: string;
  endDate: string | null;
  usageLimit: number;
  perUserLimit: number;
  usedCount: number;
  status: CouponStatus;
  createdAt: string;
}

export interface CouponPayload {
  code: string;
  title: string;
  description?: string;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number;
  startDate?: string;
  endDate?: string | null;
  usageLimit?: number;
  perUserLimit?: number;
  status?: CouponStatus;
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

export const couponApi = {
  list: (params?: { search?: string; status?: string; discountType?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    return authFetch<ListRes<Coupon>>(`${BASE}/coupons?${q}`);
  },

  getById: (id: string) =>
    authFetch<SingleRes<Coupon>>(`${BASE}/coupons/${id}`),

  create: (data: CouponPayload) =>
    authFetch<SingleRes<Coupon>>(`${BASE}/coupons`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  update: (id: string, data: CouponPayload) =>
    authFetch<SingleRes<Coupon>>(`${BASE}/coupons/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  changeStatus: (id: string, status: CouponStatus) =>
    authFetch<SingleRes<Coupon>>(`${BASE}/coupons/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  delete: (id: string) =>
    authFetch<{ success: boolean; message: string }>(`${BASE}/coupons/${id}`, { method: 'DELETE' }),
};
