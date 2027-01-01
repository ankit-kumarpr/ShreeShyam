import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] as const;
export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const;
import type { CustomerPlatform } from './customerService';

export const PAYMENT_METHODS = ['RAZORPAY', 'COD'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface OrderCustomer {
  customerCode: string;
  name: string;
  phone: string;
  email: string;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  productName: string;
  productImage: string | null;
  variantName: string;
  packQuantity: number;
  unit: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  finalPrice: number;
  itemTotal: number;
  gstPercent: number;
  taxAmount: number;
}

export interface OrderAddress {
  fullName: string;
  phone: string;
  houseNumber: string;
  latitude?: number | null;
  longitude?: number | null;
  street: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
  type: 'HOME' | 'WORK' | 'OTHER';
}

export interface OrderPricing {
  itemCount: number;
  subtotal: number;
  itemTotal: number;
  productDiscount: number;
  couponDiscount: number;
  discountAmount: number;
  deliveryCharge: number;
  handlingCharge: number;
  taxAmount: number;
  taxInclusive: boolean;
  grandTotal: number;
  currency: string;
}

export interface OrderPayment {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency: string;
  gatewayMethod: string;
  gatewayStatus: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paidAt: string | null;
  retryCount: number;
  collectedByName: string;
  attempts: { razorpayPaymentId: string | null; status: string; reason: string; source: string; at: string }[];
  refund: {
    status: string;
    amount: number;
    requestedAt: string;
    processedAt: string | null;
    razorpayRefundId: string | null;
    error: string;
  } | null;
}

export interface OrderTimelineEntry {
  type: 'ORDER' | 'PAYMENT';
  status: string;
  note: string;
  actor: string;
  actorName: string;
  at: string;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: OrderCustomer;
  placedFrom?: CustomerPlatform;
  items: Pick<OrderItem, 'productId' | 'variantId' | 'productName' | 'productImage' | 'variantName' | 'quantity'>[];
  lineCount: number;
  itemCount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  createdAt: string;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: OrderCustomer;
  placedFrom?: CustomerPlatform;
  items: OrderItem[];
  deliveryAddress: OrderAddress;
  warehouseName?: string;
  zoneName?: string;
  pricing: OrderPricing;
  grandTotal: number;
  coupon: { code: string; title: string } | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  payment: OrderPayment | null;
  razorpayOrderId: string | null;
  timeline: OrderTimelineEntry[];
  cancellation: { reason: string; by: string; at: string } | null;
  allowedTransitions: OrderStatus[];
  canCollectCod: boolean;
  paymentExpiresAt: string | null;
  paidAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderFilters {
  search?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  platform?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

interface ErrorBody {
  success: boolean;
  message?: string;
  errors?: { field: string; message: string }[];
}

interface ListRes<T> extends ErrorBody {
  data: T[];
  pagination: { total: number; page: number; pages: number; limit: number };
  statusCounts?: Partial<Record<OrderStatus, number>>;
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

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const orderError = (res: ErrorBody, fallback: string) => res.errors?.[0]?.message || res.message || fallback;

export const orderApi = {
  list: (params: OrderFilters) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    });
    return authFetch<ListRes<OrderSummary>>(`${BASE}/admin/orders?${q}`);
  },
  getById: (id: string) => authFetch<SingleRes<OrderDetail>>(`${BASE}/admin/orders/${id}`),
  updateStatus: (id: string, status: OrderStatus, note?: string, deliveryCode?: string) =>
    authFetch<SingleRes<OrderDetail>>(`${BASE}/admin/orders/${id}/status`, json('PATCH', { status, note: note || undefined, deliveryCode: deliveryCode || undefined })),
  collectCod: (id: string, note?: string) =>
    authFetch<SingleRes<OrderDetail>>(`${BASE}/admin/orders/${id}/payment/collect`, json('POST', { note: note || undefined })),
  syncPayment: (id: string) => authFetch<SingleRes<OrderDetail>>(`${BASE}/admin/orders/${id}/payment/sync`, json('POST', {})),
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  PACKED: 'Packed',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
};

export const statusLabel = (status: string) => STATUS_LABELS[status] ?? status;
export const methodLabel = (method: PaymentMethod) => (method === 'COD' ? 'Cash on Delivery' : 'Razorpay');

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const formatINR = (amount: number) => inr.format(amount || 0);

export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
