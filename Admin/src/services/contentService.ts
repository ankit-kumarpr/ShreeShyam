import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

export type PageSlug = 'about' | 'terms' | 'privacy' | 'refund' | 'shipping' | 'help';
export type FaqStatus = 'ACTIVE' | 'INACTIVE';

export interface CompanyProfile {
  companyName: string;
  tagline: string;
  logo: string;
  email: string;
  phone: string;
  alternatePhone: string;
  website: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  gstNumber: string;
  formattedAddress: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  branch: string;
  upiId: string;
}

export interface AppPage {
  slug: PageSlug;
  title: string;
  tagline: string;
  body: string;
  mission: string;
  vision: string;
  whyChoose: string;
  supportHours: string;
  supportEmail: string;
  supportPhone: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  status: FaqStatus;
}

interface ErrorBody {
  success: boolean;
  message?: string;
}

interface SingleRes<T> extends ErrorBody {
  data: T;
}

interface ListRes<T> extends ErrorBody {
  data: T[];
}

export const contentError = (res: ErrorBody, fallback: string) => res.message || fallback;

async function authFetch<T>(input: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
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

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const contentApi = {
  getCompany: () => authFetch<SingleRes<CompanyProfile>>(`${BASE}/admin/content/company`),
  saveCompany: (payload: Omit<CompanyProfile, 'logo' | 'formattedAddress'>) =>
    authFetch<SingleRes<CompanyProfile>>(`${BASE}/admin/content/company`, json('PUT', payload)),
  uploadLogo: (logo: File) => {
    const body = new FormData();
    body.append('logo', logo);
    return authFetch<SingleRes<CompanyProfile>>(`${BASE}/admin/content/company/logo`, { method: 'PATCH', body });
  },
  removeLogo: () => authFetch<SingleRes<CompanyProfile>>(`${BASE}/admin/content/company/logo`, { method: 'DELETE' }),
  getPages: () => authFetch<ListRes<AppPage>>(`${BASE}/admin/content/pages`),
  savePage: (slug: PageSlug, payload: Partial<AppPage>) =>
    authFetch<SingleRes<AppPage>>(`${BASE}/admin/content/pages/${slug}`, json('PUT', payload)),
  getFaqs: () => authFetch<ListRes<Faq>>(`${BASE}/admin/content/faqs`),
  createFaq: (payload: Omit<Faq, 'id'>) => authFetch<SingleRes<Faq>>(`${BASE}/admin/content/faqs`, json('POST', payload)),
  updateFaq: (id: string, payload: Omit<Faq, 'id'>) =>
    authFetch<SingleRes<Faq>>(`${BASE}/admin/content/faqs/${id}`, json('PATCH', payload)),
  deleteFaq: (id: string) => authFetch<SingleRes<{ id: string }>>(`${BASE}/admin/content/faqs/${id}`, { method: 'DELETE' }),
};
