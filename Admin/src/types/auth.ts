// All permission keys that exist in the backend
export type PermissionKey =
  | 'departments.view' | 'departments.create' | 'departments.edit' | 'departments.status' | 'departments.delete'
  | 'designations.view' | 'designations.create' | 'designations.edit' | 'designations.status' | 'designations.delete' | 'designations.permissions'
  | 'staff.view' | 'staff.create' | 'staff.edit' | 'staff.delete' | 'staff.permissions' | 'staff.status'
  | 'orders.view' | 'orders.update_status' | 'orders.collect_payment'
  | 'customers.view';

export type UserType = 'ADMIN' | 'EMPLOYEE';

export interface AuthUser {
  id: string;
  _id: string;
  name: string;
  email: string;
  phone: string;
  userType: UserType;
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  isSuperAdmin: boolean;
  permissions: PermissionKey[];
  department: { _id: string; name: string } | null;
  designation: { _id: string; name: string; permissions: PermissionKey[] } | null;
  permissionOverrides: { grant: PermissionKey[]; deny: PermissionKey[] };
  address?: {
    city?: string;
    state?: string;
    pincode?: string;
    locality?: string;
    street?: string;
    landmark?: string;
  } | null;
  createdAt: string;
}

// nav item visibility config
export interface NavItem {
  label: string;
  path: string;
  icon: string;
  // if undefined → visible to everyone authenticated
  // if set → user must be ADMIN, or EMPLOYEE with at least one of these permissions
  permissions?: PermissionKey[];
  adminOnly?: boolean;
}
