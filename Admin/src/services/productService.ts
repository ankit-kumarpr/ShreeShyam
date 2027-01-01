import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export type ProductType = 'SIMPLE' | 'VARIABLE';
export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'DRAFT';
export type VariantUnit = 'G' | 'KG' | 'ML' | 'L' | 'PCS' | 'PACK';

export interface CatalogImage {
  _id?: string;
  url: string;
  publicId: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductAttribute {
  name: string;
  value: string;
}

export interface ProductVariant {
  _id?: string;
  product?: string;
  name: string;
  quantity: number;
  unit: VariantUnit | string;
  sku: string;
  barcode?: string | null;
  mrp: number;
  sellingPrice: number;
  discountPercent: number;
  stock: number;
  reservedStock: number;
  lowStockThreshold: number;
  maxOrderQty: number;
  images: CatalogImage[];
  attributes: ProductAttribute[];
  status: 'ACTIVE' | 'INACTIVE';
  sortOrder: number;
}

export interface NamedRef {
  _id: string;
  name: string;
  slug: string;
  logo?: string | null;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  category: NamedRef | string;
  subCategory: NamedRef | string | null;
  brand: NamedRef | string | null;
  productType: ProductType;
  images: CatalogImage[];
  tags: string[];
  attributes: ProductAttribute[];
  gstPercent?: number;
  isFeatured: boolean;
  status: ProductStatus;
  visibility: { website: boolean; app: boolean };
  seoTitle: string;
  seoDescription: string;
  sortOrder: number;
  createdAt: string;
  primaryImage: string | null;
  variantCount: number;
  minPrice: number;
  maxPrice: number;
  totalStock: number;
  variants: ProductVariant[];
}

export interface ProductPayload {
  name: string;
  shortDescription?: string;
  description?: string;
  category: string;
  subCategory?: string;
  brand?: string;
  productType: ProductType;
  tags?: string[];
  attributes?: ProductAttribute[];
  gstPercent?: number;
  isFeatured?: boolean;
  status?: ProductStatus;
  visibilityWebsite?: boolean;
  visibilityApp?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  sortOrder?: number;
  variants: Array<Partial<ProductVariant> & { name: string; mrp: number; sellingPrice: number; sku?: string }>;
  images?: File[];
  keepImages?: CatalogImage[];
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

function appendProductForm(data: ProductPayload): FormData {
  const fd = new FormData();
  fd.append('name', data.name);
  fd.append('shortDescription', data.shortDescription ?? '');
  fd.append('description', data.description ?? '');
  fd.append('category', data.category);
  fd.append('subCategory', data.subCategory ?? '');
  fd.append('brand', data.brand ?? '');
  fd.append('productType', data.productType);
  fd.append('tags', JSON.stringify(data.tags ?? []));
  fd.append('attributes', JSON.stringify(data.attributes ?? []));
  fd.append('gstPercent', String(data.gstPercent ?? 0));
  fd.append('isFeatured', String(data.isFeatured ?? false));
  fd.append('status', data.status ?? 'DRAFT');
  fd.append('visibilityWebsite', String(data.visibilityWebsite ?? true));
  fd.append('visibilityApp', String(data.visibilityApp ?? true));
  fd.append('seoTitle', data.seoTitle ?? '');
  fd.append('seoDescription', data.seoDescription ?? '');
  fd.append('sortOrder', String(data.sortOrder ?? 0));
  fd.append('variants', JSON.stringify(data.variants));
  if (data.keepImages) fd.append('keepImages', JSON.stringify(data.keepImages));
  (data.images ?? []).forEach((file) => fd.append('images', file));
  return fd;
}

export const productApi = {
  list: (params?: {
    search?: string; status?: string; category?: string; subCategory?: string;
    brand?: string; productType?: string; visibility?: string; featured?: string;
    page?: number; limit?: number;
  }) => {
    const q = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    return authFetch<ListRes<Product>>(`${BASE}/products?${q}`);
  },

  getById: (id: string) =>
    authFetch<SingleRes<Product>>(`${BASE}/products/${id}`),

  nextSkus: (count = 1) =>
    authFetch<SingleRes<{ prefix: string; skus: string[]; next: string }>>(`${BASE}/products/next-sku?count=${count}`),

  create: (data: ProductPayload) =>
    authFetch<SingleRes<Product>>(`${BASE}/products`, { method: 'POST', body: appendProductForm(data) }),

  update: (id: string, data: ProductPayload) =>
    authFetch<SingleRes<Product>>(`${BASE}/products/${id}`, { method: 'PATCH', body: appendProductForm(data) }),

  changeStatus: (id: string, status: ProductStatus) =>
    authFetch<SingleRes<Product>>(`${BASE}/products/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  delete: (id: string) =>
    authFetch<{ success: boolean; message: string }>(`${BASE}/products/${id}`, { method: 'DELETE' }),

  addImages: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((file) => fd.append('images', file));
    return authFetch<SingleRes<CatalogImage[]>>(`${BASE}/products/${id}/images`, { method: 'POST', body: fd });
  },

  reorderImages: (id: string, order: string[]) =>
    authFetch<SingleRes<CatalogImage[]>>(`${BASE}/products/${id}/images/reorder`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order }),
    }),

  setPrimaryImage: (id: string, imageId: string) =>
    authFetch<SingleRes<CatalogImage[]>>(`${BASE}/products/${id}/images/${imageId}/primary`, { method: 'PATCH' }),

  deleteImage: (id: string, imageId: string) =>
    authFetch<SingleRes<CatalogImage[]>>(`${BASE}/products/${id}/images/${imageId}`, { method: 'DELETE' }),

  addVariantImages: (productId: string, variantId: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((file) => fd.append('images', file));
    return authFetch<SingleRes<ProductVariant>>(`${BASE}/products/${productId}/variants/${variantId}`, {
      method: 'PATCH',
      body: fd,
    });
  },

  updateVariantStock: (productId: string, variantId: string, stock: { stock?: number; reservedStock?: number; lowStockThreshold?: number; maxOrderQty?: number }) =>
    authFetch<SingleRes<ProductVariant>>(`${BASE}/products/${productId}/variants/${variantId}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stock),
    }),
};
