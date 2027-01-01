import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';
import type { OrderAddress, OrderSummary } from './orderService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export const CUSTOMER_STATUSES = ['ACTIVE', 'PENDING', 'INACTIVE', 'BLOCKED'] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const CUSTOMER_PLATFORMS = ['app', 'website'] as const;
export type CustomerPlatform = (typeof CUSTOMER_PLATFORMS)[number];
export const customerPlatformLabel = (platform?: CustomerPlatform | null) => (platform === 'website' ? 'Website' : 'App');

export interface CustomerSummary {
  id: string;
  customerId: string;
  name: string;
  phone: string;
  email: string;
  accountStatus: CustomerStatus;
  lastLoginAt: string | null;
  registeredFrom?: CustomerPlatform;
  lastLoginFrom?: CustomerPlatform | null;
  createdAt: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface CustomerDetail extends CustomerSummary {
  addresses: (OrderAddress & { id: string; isDefault: boolean })[];
  recentOrders: OrderSummary[];
}

interface ErrorBody {
  success: boolean;
  message?: string;
  errors?: { field: string; message: string }[];
}

interface ListRes<T> extends ErrorBody {
  data: T[];
  pagination: { total: number; page: number; pages: number; limit: number };
}

interface SingleRes<T> extends ErrorBody {
  data: T;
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

export const customerStatusLabel = (status: CustomerStatus) => status.charAt(0) + status.slice(1).toLowerCase();

export const customerApi = {
  list: (params: { search?: string; status?: string; platform?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    return authFetch<ListRes<CustomerSummary>>(`${BASE}/admin/customers?${q}`);
  },
  getById: (id: string) => authFetch<SingleRes<CustomerDetail>>(`${BASE}/admin/customers/${id}`),
};
