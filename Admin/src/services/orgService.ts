import { api } from './apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Department {
  _id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

export interface Designation {
  _id: string;
  name: string;
  department: { _id: string; name: string } | string;
  status: 'ACTIVE' | 'INACTIVE';
  permissions: string[];
  createdAt: string;
}

interface ListResponse<T> {
  success: boolean;
  data: T[];
  pagination: { total: number; page: number; pages: number; limit: number };
}

interface SingleResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// ── Department API ────────────────────────────────────────────────────────────

export const departmentApi = {
  list: (params?: { search?: string; status?: string; page?: number; limit?: number }) =>
    api.get<ListResponse<Department>>('/admin/departments/list', params as Record<string, string | number | boolean | undefined>),

  getById: (id: string) =>
    api.get<SingleResponse<Department>>(`/admin/departments/details/${id}`),

  create: (name: string) =>
    api.post<SingleResponse<Department>>('/admin/departments/create', { name }),

  update: (id: string, name: string) =>
    api.patch<SingleResponse<Department>>(`/admin/departments/update/${id}`, { name }),

  changeStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    api.patch<SingleResponse<Department>>(`/admin/departments/status/${id}`, { status }),

  delete: (id: string) =>
    api.delete<{ success: boolean; message: string }>(`/admin/departments/${id}`),
};

// ── Designation API ───────────────────────────────────────────────────────────

export const designationApi = {
  list: (params?: { search?: string; status?: string; department?: string; page?: number; limit?: number }) =>
    api.get<ListResponse<Designation>>('/admin/designations/list', params as Record<string, string | number | boolean | undefined>),

  getById: (id: string) =>
    api.get<SingleResponse<Designation>>(`/admin/designations/details/${id}`),

  listByDepartment: (departmentId: string) =>
    api.get<{ success: boolean; data: Designation[] }>(`/admin/designations/list/department/${departmentId}`),

  create: (name: string, department: string) =>
    api.post<SingleResponse<Designation>>('/admin/designations/create', { name, department }),

  update: (id: string, data: { name?: string; permissions?: string[] }) =>
    api.patch<SingleResponse<Designation>>(`/admin/designations/update/${id}`, data),

  setPermissions: (id: string, permissions: string[]) =>
    api.put<SingleResponse<Designation>>(`/admin/designations/${id}/permissions`, { permissions }),

  changeStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    api.patch<SingleResponse<Designation>>(`/admin/designations/status/${id}`, { status }),

  delete: (id: string) =>
    api.delete<{ success: boolean; message: string }>(`/admin/designations/${id}`),
};
