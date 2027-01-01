// Order types
export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled' | 'Shipped';
export type PaymentStatus = 'Paid' | 'Unpaid' | 'Refunded' | 'Partial';

export interface Order {
  id: string;
  customer: string;
  product: string;
  amount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  date: string;
  items: number;
}

// Inventory types
export type StockStatus = 'In Stock' | 'Low Stock' | 'Needs Reordering' | 'Out of Stock';

export interface Product {
  id: string;
  name: string;
  category: string;
  currentStock: number;
  threshold: number;
  reorderQuantity: number;
  status: StockStatus;
  supplier: string;
  leadTime: string;
  price: number;
  sku: string;
}

// Delivery types
export type DeliveryStatus = 'On the way' | 'Delivered' | 'Pending' | 'Failed' | 'Processing';

export interface Delivery {
  id: string;
  trackingId: string;
  customer: string;
  partner: string;
  pickup: string;
  destination: string;
  status: DeliveryStatus;
  estimatedArrival: string;
  departureDate: string;
  orderId: string;
}

// Customer types
export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpending: number;
  registrationDate: string;
  status: 'Active' | 'Inactive';
  avatar?: string;
}

// Dashboard types
export interface StatsCard {
  title: string;
  value: string;
  percentage: string;
  isPositive: boolean;
  color: string;
  iconBg: string;
  isHighlighted?: boolean;
}

export interface StockItem {
  product: string;
  threshold: number;
  current: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'order' | 'stock' | 'delivery' | 'system';
}

export interface DateRange {
  label: string;
  value: string;
}
