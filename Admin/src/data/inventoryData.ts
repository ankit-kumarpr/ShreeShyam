import type { Product } from '../types';

export const inventoryData: Product[] = [
  { id: 'PRD-001', name: 'Apples', category: 'Fruits', currentStock: 50, threshold: 100, reorderQuantity: 50, status: 'Needs Reordering', supplier: 'ABC Fruit Suppliers', leadTime: '2 days', price: 2.99, sku: 'FRT-APL-001' },
  { id: 'PRD-002', name: 'Bananas', category: 'Fruits', currentStock: 150, threshold: 100, reorderQuantity: 0, status: 'In Stock', supplier: 'Fresh Foods Ltd', leadTime: '1 day', price: 1.49, sku: 'FRT-BAN-002' },
  { id: 'PRD-003', name: 'Milk', category: 'Dairy', currentStock: 30, threshold: 80, reorderQuantity: 50, status: 'Low Stock', supplier: 'Dairy Fresh', leadTime: '1 day', price: 3.49, sku: 'DRY-MLK-003' },
  { id: 'PRD-004', name: 'Rice', category: 'Grains', currentStock: 250, threshold: 100, reorderQuantity: 0, status: 'In Stock', supplier: 'Grain Suppliers', leadTime: '3 days', price: 5.99, sku: 'GRN-RCE-004' },
  { id: 'PRD-005', name: 'Eggs', category: 'Dairy', currentStock: 40, threshold: 100, reorderQuantity: 60, status: 'Needs Reordering', supplier: 'Farm Fresh', leadTime: '2 days', price: 4.99, sku: 'DRY-EGG-005' },
  { id: 'PRD-006', name: 'Bread', category: 'Bakery', currentStock: 20, threshold: 50, reorderQuantity: 30, status: 'Low Stock', supplier: 'Daily Bakery', leadTime: '1 day', price: 2.49, sku: 'BKR-BRD-006' },
  { id: 'PRD-007', name: 'Tomatoes', category: 'Vegetables', currentStock: 90, threshold: 100, reorderQuantity: 10, status: 'Low Stock', supplier: 'Green Farms', leadTime: '2 days', price: 1.99, sku: 'VEG-TMT-007' },
  { id: 'PRD-008', name: 'Potatoes', category: 'Vegetables', currentStock: 300, threshold: 100, reorderQuantity: 0, status: 'In Stock', supplier: 'ABC Vegetables', leadTime: '2 days', price: 1.29, sku: 'VEG-POT-008' },
  { id: 'PRD-009', name: 'Chicken', category: 'Meat', currentStock: 45, threshold: 80, reorderQuantity: 35, status: 'Low Stock', supplier: 'Prime Meats', leadTime: '1 day', price: 8.99, sku: 'MET-CHK-009' },
  { id: 'PRD-010', name: 'Beef', category: 'Meat', currentStock: 25, threshold: 60, reorderQuantity: 35, status: 'Needs Reordering', supplier: 'Prime Meats', leadTime: '2 days', price: 12.99, sku: 'MET-BEF-010' },
  { id: 'PRD-011', name: 'Butter', category: 'Dairy', currentStock: 180, threshold: 100, reorderQuantity: 0, status: 'In Stock', supplier: 'Dairy Fresh', leadTime: '1 day', price: 4.49, sku: 'DRY-BTR-011' },
  { id: 'PRD-012', name: 'Olive Oil', category: 'Pantry', currentStock: 95, threshold: 50, reorderQuantity: 0, status: 'In Stock', supplier: 'Mediterranean Foods', leadTime: '5 days', price: 9.99, sku: 'PNT-OLO-012' },
];
