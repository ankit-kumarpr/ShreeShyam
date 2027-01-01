import type { Order } from '../types';

export const ordersData: Order[] = [
  { id: 'ORD-2024-001', customer: 'John Smith', product: 'Fresh Vegetables Pack', amount: 45.99, paymentStatus: 'Paid', orderStatus: 'Completed', date: '2024-07-10', items: 3 },
  { id: 'ORD-2024-002', customer: 'Sarah Johnson', product: 'Dairy Bundle', amount: 32.50, paymentStatus: 'Paid', orderStatus: 'Processing', date: '2024-07-10', items: 2 },
  { id: 'ORD-2024-003', customer: 'Michael Brown', product: 'Meat Selection', amount: 89.00, paymentStatus: 'Unpaid', orderStatus: 'Pending', date: '2024-07-09', items: 4 },
  { id: 'ORD-2024-004', customer: 'Emily Davis', product: 'Organic Fruits', amount: 28.75, paymentStatus: 'Paid', orderStatus: 'Shipped', date: '2024-07-09', items: 2 },
  { id: 'ORD-2024-005', customer: 'Robert Wilson', product: 'Bakery Items', amount: 15.20, paymentStatus: 'Refunded', orderStatus: 'Cancelled', date: '2024-07-08', items: 1 },
  { id: 'ORD-2024-006', customer: 'Jessica Martinez', product: 'Pantry Essentials', amount: 67.40, paymentStatus: 'Paid', orderStatus: 'Completed', date: '2024-07-08', items: 7 },
  { id: 'ORD-2024-007', customer: 'David Anderson', product: 'Frozen Foods Bundle', amount: 54.90, paymentStatus: 'Partial', orderStatus: 'Processing', date: '2024-07-07', items: 5 },
  { id: 'ORD-2024-008', customer: 'Lisa Thomas', product: 'Weekly Grocery Box', amount: 112.00, paymentStatus: 'Paid', orderStatus: 'Completed', date: '2024-07-07', items: 10 },
  { id: 'ORD-2024-009', customer: 'James Garcia', product: 'Beverages Pack', amount: 38.60, paymentStatus: 'Unpaid', orderStatus: 'Pending', date: '2024-07-06', items: 3 },
  { id: 'ORD-2024-010', customer: 'Amy Lee', product: 'Snacks Collection', amount: 22.30, paymentStatus: 'Paid', orderStatus: 'Shipped', date: '2024-07-06', items: 2 },
  { id: 'ORD-2024-011', customer: 'Chris Moore', product: 'Health Foods', amount: 76.80, paymentStatus: 'Paid', orderStatus: 'Completed', date: '2024-07-05', items: 6 },
  { id: 'ORD-2024-012', customer: 'Patricia Taylor', product: 'Spice Kit', amount: 19.95, paymentStatus: 'Paid', orderStatus: 'Completed', date: '2024-07-05', items: 4 },
  { id: 'ORD-2024-013', customer: 'Mark Jackson', product: 'Seafood Special', amount: 95.50, paymentStatus: 'Unpaid', orderStatus: 'Pending', date: '2024-07-04', items: 3 },
  { id: 'ORD-2024-014', customer: 'Nancy White', product: 'Breakfast Bundle', amount: 41.20, paymentStatus: 'Paid', orderStatus: 'Processing', date: '2024-07-04', items: 5 },
  { id: 'ORD-2024-015', customer: 'Kevin Harris', product: 'Vegetarian Pack', amount: 58.75, paymentStatus: 'Paid', orderStatus: 'Shipped', date: '2024-07-03', items: 6 },
];
