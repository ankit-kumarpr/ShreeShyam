import { getAccessToken, setAccessToken, apiRefreshToken } from './authService';

import { API_BASE_URL, timedFetch } from '../config/api';

const BASE = API_BASE_URL;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Employee {
  _id: string;
  name: string;
  email: string;
  phone: string;
  userType: 'EMPLOYEE';
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  isSuperAdmin: false;
  department: { _id: string; name: string } | null;
  designation: { _id: string; name: string; permissions: string[] } | null;
  address: {
    street: string; locality: string; city: string;
    state: string; pincode: string; landmark?: string;
  };
  permissionOverrides: { grant: string[]; deny: string[] };
  permissions: string[];
  effective: { base: string[]; grant: string[]; deny: string[] };
  documents: {
    _id: string; name: string; url: string;
    originalName: string; mimeType: string; size: number;
  }[];
  createdAt: string;
}

export interface DocumentEntry {
  name: string;
  file: File;
}

export interface CreateEmployeePayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  department: string;
  designation: string;
  status?: 'ACTIVE' | 'INACTIVE';
  address: {
    street: string; locality: string; city: string;
    state: string; pincode: string; landmark?: string;
  };
  grant?: string[];
  deny?: string[];
  documents?: DocumentEntry[];
}

export interface UpdateEmployeePayload {
  name?: string;
  phone?: string;
  password?: string;
  department?: string;
  designation?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  address?: Partial<CreateEmployeePayload['address']>;
}

interface ListResponse {
  success: boolean;
  data: Employee[];
  pagination: { page: number; limit: number; total: number; pages: number };
  message?: string;
}

interface SingleResponse {
  success: boolean;
  data: Employee;
  message?: string;
}

// ── FormData fetch (for file uploads) ────────────────────────────────────────

async function formDataRequest<T>(
  method: 'POST' | 'PATCH',
  path: string,
  formData: FormData,
  retry = true,
): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  // Do NOT set Content-Type — browser sets multipart boundary automatically

  const res = await timedFetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: formData,
  });

  if (res.status === 401 && retry) {
    const refreshed = await apiRefreshToken();
    if (refreshed.success && refreshed.data?.accessToken) {
      setAccessToken(refreshed.data.accessToken);
      return formDataRequest<T>(method, path, formData, false);
    }
    setAccessToken(null);
    sessionStorage.removeItem('ge_auth_user');
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  return res.json() as Promise<T>;
}

function buildCreateFormData(payload: CreateEmployeePayload): FormData {
  const fd = new FormData();
  fd.append('name', payload.name);
  fd.append('email', payload.email);
  fd.append('phone', payload.phone);
  fd.append('password', payload.password);
  fd.append('department', payload.department);
  fd.append('designation', payload.designation);
  fd.append('status', payload.status ?? 'ACTIVE');
  fd.append('address', JSON.stringify(payload.address));
  fd.append('grant', JSON.stringify(payload.grant ?? []));
  fd.append('deny', JSON.stringify(payload.deny ?? []));

  if (payload.documents?.length) {
    const names: string[] = [];
    payload.documents.forEach((doc) => {
      fd.append('documents', doc.file);
      names.push(doc.name);
    });
    fd.append('documentNames', JSON.stringify(names));
  }
  return fd;
}

// ── API ───────────────────────────────────────────────────────────────────────

import { api } from './apiClient';

export const staffApi = {
  list: (params?: {
    search?: string; status?: string; department?: string;
    designation?: string; page?: number; limit?: number;
  }) =>
    api.get<ListResponse>('/admin/staff', params as Record<string, string | number | boolean | undefined>),

  getById: (id: string) =>
    api.get<SingleResponse>(`/admin/staff/${id}`),

  create: (payload: CreateEmployeePayload) =>
    formDataRequest<SingleResponse>('POST', '/admin/staff', buildCreateFormData(payload)),

  update: (id: string, payload: UpdateEmployeePayload) =>
    api.patch<SingleResponse>(`/admin/staff/${id}`, {
      ...payload,
      ...(payload.address ? { address: JSON.stringify(payload.address) } : {}),
    }),

  delete: (id: string) =>
    api.delete<{ success: boolean; message: string }>(`/admin/staff/${id}`),

  setPermissions: (id: string, grant: string[], deny: string[]) =>
    api.put<SingleResponse>(`/admin/staff/${id}/permissions`, { grant, deny }),
};
