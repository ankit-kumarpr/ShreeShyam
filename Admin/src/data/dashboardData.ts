import type { StockItem, NotificationItem } from '../types';

export const statsData = [
  {
    title: 'Total Orders',
    value: '35,500',
    percentage: '+2.08%',
    isPositive: true,
    color: '#167A45',
    iconBg: '#EFFAF3',
    icon: 'ShoppingCart',
    isHighlighted: false,
  },
  {
    title: 'Orders Completed',
    value: '20,000',
    percentage: '-11.08%',
    isPositive: false,
    color: '#22C55E',
    iconBg: '#F0FDF4',
    icon: 'CheckCircle',
    isHighlighted: false,
  },
  {
    title: 'Orders Cancelled',
    value: '5,000',
    percentage: '-9.05%',
    isPositive: false,
    color: '#EF4444',
    iconBg: '#FEF2F2',
    icon: 'XCircle',
    isHighlighted: false,
  },
  {
    title: 'Orders Pending',
    value: '10,500',
    percentage: '+2.08%',
    isPositive: true,
    color: '#FACC15',
    iconBg: 'rgba(255,255,255,0.2)',
    icon: 'Clock',
    isHighlighted: true,
  },
];

export const orderSourcesData = {
  monthly: [
    { name: 'Website Orders', value: 40, color: '#167A45', amount: '500,000' },
    { name: 'Mobile App Orders', value: 35, color: '#22C55E', amount: '1000,000' },
    { name: 'In-Store Orders', value: 25, color: '#8B5CF6', amount: '345,000' },
  ],
  weekly: [
    { name: 'Website Orders', value: 38, color: '#167A45', amount: '120,000' },
    { name: 'Mobile App Orders', value: 37, color: '#22C55E', amount: '250,000' },
    { name: 'In-Store Orders', value: 25, color: '#8B5CF6', amount: '85,000' },
  ],
  daily: [
    { name: 'Website Orders', value: 42, color: '#167A45', amount: '18,000' },
    { name: 'Mobile App Orders', value: 33, color: '#22C55E', amount: '36,000' },
    { name: 'In-Store Orders', value: 25, color: '#8B5CF6', amount: '12,000' },
  ],
};

export const orderSourcesTotals = {
  monthly: '2,350',
  weekly: '590',
  daily: '84',
};

export const stockLevelData: StockItem[] = [
  { product: 'Milk', threshold: 200, current: 150 },
  { product: 'Rice', threshold: 180, current: 220 },
  { product: 'Beef', threshold: 160, current: 90 },
  { product: 'Eggs', threshold: 200, current: 130 },
  { product: 'Tuna', threshold: 150, current: 80 },
  { product: 'Salt', threshold: 120, current: 190 },
  { product: 'Corn', threshold: 180, current: 100 },
  { product: 'Soup', threshold: 160, current: 70 },
  { product: 'Kale', threshold: 100, current: 60 },
  { product: 'Pork', threshold: 170, current: 140 },
  { product: 'Lamb', threshold: 150, current: 50 },
  { product: 'Beans', threshold: 140, current: 110 },
];

export const deliveryInfo = {
  trackingId: '#1712-72-72jk',
  status: 'On the way' as const,
  departure: 'California',
  departureDate: '09/07/2024 - 10:30AM',
  destination: 'New York',
  estimatedArrival: '12/07/2024 - 08:30AM',
};

export const notifications: NotificationItem[] = [
  {
    id: '1',
    title: 'New Order Received',
    message: 'Order #ORD-2024-001 from John Smith',
    time: '5 min ago',
    read: false,
    type: 'order',
  },
  {
    id: '2',
    title: 'Low Stock Alert',
    message: 'Milk is running low (30 units)',
    time: '15 min ago',
    read: false,
    type: 'stock',
  },
  {
    id: '3',
    title: 'Delivery Update',
    message: 'Order #ORD-2024-089 delivered successfully',
    time: '1 hour ago',
    read: true,
    type: 'delivery',
  },
  {
    id: '4',
    title: 'System Update',
    message: 'Dashboard data refreshed',
    time: '2 hours ago',
    read: true,
    type: 'system',
  },
];
