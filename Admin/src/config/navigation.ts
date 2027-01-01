import type { PermissionKey } from '../types/auth';

export interface NavItemConfig {
  label: string;
  path: string;
  iconName: string;
  permissions?: PermissionKey[];
  adminOnly?: boolean;
  /** Children → renders as collapsible dropdown in sidebar */
  children?: NavItemConfig[];
  /** Match this path exactly instead of as a prefix */
  end?: boolean;
  /** Keep the current query string when the item is clicked */
  keepSearch?: boolean;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    iconName: 'LayoutDashboard',
  },
  {
    label: 'Orders',
    path: '/dashboard/orders',
    iconName: 'ShoppingCart',
    permissions: ['orders.view'],
    children: [
      { label: 'All Orders', path: '/dashboard/orders', iconName: 'ShoppingCart', permissions: ['orders.view'], end: true, keepSearch: true },
      { label: 'Pending', path: '/dashboard/orders/pending', iconName: 'Clock', permissions: ['orders.view'], keepSearch: true },
      { label: 'Confirmed', path: '/dashboard/orders/confirmed', iconName: 'CircleCheck', permissions: ['orders.view'], keepSearch: true },
      { label: 'Processing', path: '/dashboard/orders/processing', iconName: 'Cog', permissions: ['orders.view'], keepSearch: true },
      { label: 'Packed', path: '/dashboard/orders/packed', iconName: 'PackageCheck', permissions: ['orders.view'], keepSearch: true },
      { label: 'Out for Delivery', path: '/dashboard/orders/out-for-delivery', iconName: 'Truck', permissions: ['orders.view'], keepSearch: true },
      { label: 'Delivered', path: '/dashboard/orders/delivered', iconName: 'CircleCheckBig', permissions: ['orders.view'], keepSearch: true },
      { label: 'Cancelled', path: '/dashboard/orders/cancelled', iconName: 'CircleX', permissions: ['orders.view'], keepSearch: true },
    ],
  },
  {
    label: 'Customers',
    path: '/dashboard/customers',
    iconName: 'Users',
    permissions: ['customers.view'],
  },
  {
    label: 'Reports & Analytics',
    path: '/dashboard/reports',
    iconName: 'BarChart2',
    adminOnly: true,
  },
  {
    label: 'Organization',
    path: '/dashboard/organization',
    iconName: 'Building2',
    adminOnly: true,
    children: [
      {
        label: 'Departments',
        path: '/dashboard/organization/departments',
        iconName: 'Layers',
        permissions: ['departments.view'],
        adminOnly: true,
      },
      {
        label: 'Designations',
        path: '/dashboard/organization/designations',
        iconName: 'Briefcase',
        permissions: ['designations.view'],
        adminOnly: true,
      },
    ],
  },
  {
    label: 'Products',
    path: '/dashboard/products',
    iconName: 'Box',
    adminOnly: true,
    children: [
      {
        label: 'All Products',
        path: '/dashboard/products/list',
        iconName: 'Box',
        adminOnly: true,
      },
      {
        label: 'Brands',
        path: '/dashboard/products/brands',
        iconName: 'Award',
        adminOnly: true,
      },
    ],
  },
  {
    label: 'Categories',
    path: '/dashboard/categories',
    iconName: 'Tag',
    adminOnly: true,
    children: [
      {
        label: 'All Categories',
        path: '/dashboard/categories/list',
        iconName: 'Tag',
        adminOnly: true,
      },
      {
        label: 'Sub-Categories',
        path: '/dashboard/categories/sub',
        iconName: 'Tags',
        adminOnly: true,
      },
    ],
  },
  {
    label: 'Coupons',
    path: '/dashboard/coupons',
    iconName: 'Ticket',
    adminOnly: true,
  },
  {
    label: 'Promotional Banner',
    path: '/dashboard/banners',
    iconName: 'Image',
    adminOnly: true,
    children: [
      {
        label: 'Website Banner',
        path: '/dashboard/banners/website',
        iconName: 'Monitor',
        adminOnly: true,
      },
      {
        label: 'Application Banner',
        path: '/dashboard/banners/application',
        iconName: 'Smartphone',
        adminOnly: true,
      },
      {
        label: 'Promotion Banner',
        path: '/dashboard/banners/promotion',
        iconName: 'Image',
        adminOnly: true,
      },
      {
        label: 'Category',
        path: '/dashboard/banners/category',
        iconName: 'Layers',
        adminOnly: true,
      },
    ],
  },
  {
    label: 'Staff Management',
    path: '/dashboard/staff',
    iconName: 'UsersRound',
    permissions: ['staff.view'],
    adminOnly: true,
  },
  {
    label: 'Warehouses',
    path: '/dashboard/warehouses',
    iconName: 'Warehouse',
    adminOnly: true,
  },
  {
    label: 'Zones',
    path: '/dashboard/zones',
    iconName: 'MapPinned',
    adminOnly: true,
  },
  {
    label: 'Stock',
    path: '/dashboard/stock',
    iconName: 'Boxes',
    adminOnly: true,
    children: [
      {
        label: 'Stock Entry',
        path: '/dashboard/stock/entry',
        iconName: 'PackagePlus',
        adminOnly: true,
      },
      {
        label: 'Assign Stock',
        path: '/dashboard/stock/assign',
        iconName: 'ArrowLeftRight',
        adminOnly: true,
      },
      {
        label: 'Warehouse Stock',
        path: '/dashboard/stock/warehouse',
        iconName: 'Warehouse',
        adminOnly: true,
      },
      {
        label: 'Sold Report',
        path: '/dashboard/stock/sold',
        iconName: 'ShoppingCart',
        adminOnly: true,
      },
      {
        label: 'Stock History',
        path: '/dashboard/stock/history',
        iconName: 'Clock',
        adminOnly: true,
      },
    ],
  },
  {
    label: 'Company Profile',
    path: '/dashboard/company',
    iconName: 'Landmark',
    adminOnly: true,
  },
  {
    label: 'App Content',
    path: '/dashboard/content',
    iconName: 'FileText',
    adminOnly: true,
  },
  {
    label: 'API Key',
    path: '/dashboard/api-key',
    iconName: 'KeyRound',
    adminOnly: true,
  },
  {
    label: 'My Account',
    path: '/dashboard/account',
    iconName: 'User',
  },
];
