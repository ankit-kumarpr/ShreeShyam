import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export interface PageMeta {
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  phone: string;
  address: string;
  latitude: number;
  longitude: number;
  status: 'ACTIVE' | 'INACTIVE';
  zoneCount: number;
}

export interface ZonePoint {
  lat: number;
  lng: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  polygon: ZonePoint[];
  warehouse: { id: string; name: string; code: string } | null;
}

export interface StockRow {
  id: string;
  productName: string;
  variantId: string;
  variantName: string;
  sku: string;
  location: 'production' | 'warehouse';
  warehouseId: string | null;
  warehouseName: string;
  stock: number;
  reservedStock: number;
  available: number;
  lowStockThreshold: number;
}

export interface VariantOption {
  id: string;
  label: string;
  sku: string;
}

export interface StockSummary {
  productionStock: number;
  warehouseStock: number;
  totalStock: number;
  sold: number;
  returned: number;
  netSold: number;
}

export interface StockLocationTotal {
  warehouseId: string | null;
  warehouseName: string;
  stock: number;
  reservedStock: number;
  available: number;
  products: number;
}

export interface SoldRow {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  warehouseId: string | null;
  warehouseName: string;
  sold: number;
  returned: number;
  netSold: number;
  stockLeft: number;
}

export interface StockMovementRow {
  id: string;
  type: 'PRODUCTION_IN' | 'TRANSFER' | 'ORDER_DEDUCT' | 'ORDER_RELEASE' | 'ADJUST';
  quantity: number;
  productName: string;
  variantId: string | null;
  variantName: string;
  sku: string;
  fromWarehouseId: string | null;
  toWarehouseId: string | null;
  fromProduction: boolean;
  toProduction: boolean;
  from: string;
  to: string;
  note: string;
  actorName: string;
  createdAt: string;
}

interface ReportRes {
  success: boolean;
  message: string;
  data: {
    summary: StockSummary;
    locations: StockLocationTotal[];
    sold: SoldRow[];
  };
  pagination: PageMeta;
}

interface ListRes<T> {
  success: boolean;
  message: string;
  data: T[];
  pagination: PageMeta;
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

const qs = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
};

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export interface PlaceSuggestion {
  placeId: string;
  title: string;
  subtitle: string;
}

export async function searchArea(q: string) {
  const res = await timedFetch(`${BASE}/location/search?q=${encodeURIComponent(q)}`);
  return res.json() as Promise<{ success: boolean; message: string; data: PlaceSuggestion[] }>;
}

export async function getAreaPlace(placeId: string) {
  const res = await timedFetch(`${BASE}/location/place/${encodeURIComponent(placeId)}`);
  return res.json() as Promise<{ success: boolean; message: string; data: { latitude: number; longitude: number; formattedAddress: string } }>;
}

export async function reverseArea(lat: number, lng: number) {
  const res = await timedFetch(`${BASE}/location/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`);
  return res.json() as Promise<{ success: boolean; message: string; data: { latitude: number; longitude: number; formattedAddress: string } }>;
}

export async function geocodeArea(q: string) {
  const res = await timedFetch(`${BASE}/location/geocode?q=${encodeURIComponent(q)}`);
  return res.json() as Promise<{ success: boolean; message: string; data: { latitude: number; longitude: number; formattedAddress: string } }>;
}

export const warehouseApi = {
  list: (params: Record<string, string | number | undefined>) =>
    authFetch<ListRes<Warehouse>>(`${BASE}/admin/warehouses${qs(params)}`),
  create: (payload: Partial<Warehouse>) => authFetch<SingleRes<Warehouse>>(`${BASE}/admin/warehouses`, json('POST', payload)),
  update: (id: string, payload: Partial<Warehouse>) =>
    authFetch<SingleRes<Warehouse>>(`${BASE}/admin/warehouses/${id}`, json('PATCH', payload)),
  remove: (id: string) => authFetch<SingleRes<{ id: string }>>(`${BASE}/admin/warehouses/${id}`, { method: 'DELETE' }),
  zones: (params: Record<string, string | number | undefined>) =>
    authFetch<ListRes<DeliveryZone>>(`${BASE}/admin/warehouses/zones${qs(params)}`),
  createZone: (payload: { warehouse: string; name: string; polygon: ZonePoint[]; status?: 'ACTIVE' | 'INACTIVE' }) =>
    authFetch<SingleRes<DeliveryZone>>(`${BASE}/admin/warehouses/zones`, json('POST', payload)),
  updateZone: (id: string, payload: { warehouse?: string; name?: string; polygon?: ZonePoint[]; status?: 'ACTIVE' | 'INACTIVE' }) =>
    authFetch<SingleRes<DeliveryZone>>(`${BASE}/admin/warehouses/zones/${id}`, json('PATCH', payload)),
  removeZone: (id: string) => authFetch<SingleRes<{ id: string }>>(`${BASE}/admin/warehouses/zones/${id}`, { method: 'DELETE' }),
  stock: (params: Record<string, string | number | undefined>) =>
    authFetch<ListRes<StockRow>>(`${BASE}/admin/warehouses/stock${qs(params)}`),
  variants: (search: string) =>
    authFetch<SingleRes<VariantOption[]>>(`${BASE}/admin/warehouses/stock/variants${qs({ search })}`),
  addProduction: (payload: { variantId: string; quantity: number; note?: string }) =>
    authFetch<SingleRes<{ variantId: string }>>(`${BASE}/admin/warehouses/stock/production`, json('POST', payload)),
  transfer: (payload: { variantId: string; fromWarehouse: string | null; toWarehouse: string | null; quantity: number; note?: string }) =>
    authFetch<SingleRes<{ variantId: string }>>(`${BASE}/admin/warehouses/stock/transfer`, json('POST', payload)),
  adjust: (payload: { variantId: string; warehouse: string | null; stock: number; note?: string }) =>
    authFetch<SingleRes<{ variantId: string }>>(`${BASE}/admin/warehouses/stock/adjust`, json('POST', payload)),
  report: (params: Record<string, string | number | undefined>) =>
    authFetch<ReportRes>(`${BASE}/admin/warehouses/stock/report${qs(params)}`),
  movements: (params: Record<string, string | number | undefined>) =>
    authFetch<ListRes<StockMovementRow>>(`${BASE}/admin/warehouses/stock/movements${qs(params)}`),
  updateMovement: (id: string, payload: { quantity: number; fromWarehouse?: string | null; toWarehouse?: string | null; note?: string }) =>
    authFetch<SingleRes<{ id: string }>>(`${BASE}/admin/warehouses/stock/movements/${id}`, json('PATCH', payload)),
  deleteMovement: (id: string) =>
    authFetch<SingleRes<{ id: string }>>(`${BASE}/admin/warehouses/stock/movements/${id}`, { method: 'DELETE' }),
};
