import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Product, Order, NotificationItem } from '../types';

interface AdminContextType {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  products: Product[];
  setProducts: (products: Product[]) => void;
  orders: Order[];
  setOrders: (orders: Order[]) => void;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  unreadCount: number;
  resetToDefaults: () => void;
}

const AdminContext = createContext<AdminContextType | null>(null);

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

const DEMO_NOTIFICATION_IDS = new Set(['1', '2', '3', '4']);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [products, setProductsState] = useState<Product[]>(() => loadFromStorage('grocer_products', []));
  const [orders, setOrdersState] = useState<Order[]>(() => loadFromStorage('grocer_orders', []));
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    const stored = loadFromStorage<NotificationItem[]>('grocer_notifications', []);
    return stored.filter((item) => !DEMO_NOTIFICATION_IDS.has(item.id));
  });

  const setProducts = (p: Product[]) => {
    setProductsState(p);
    localStorage.setItem('grocer_products', JSON.stringify(p));
  };

  const setOrders = (o: Order[]) => {
    setOrdersState(o);
    localStorage.setItem('grocer_orders', JSON.stringify(o));
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => {
      const updated = prev.map(n => n.id === id ? { ...n, read: true } : n);
      localStorage.setItem('grocer_notifications', JSON.stringify(updated));
      return updated;
    });
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const resetToDefaults = () => {
    setProducts([]);
    setOrders([]);
    localStorage.removeItem('grocer_products');
    localStorage.removeItem('grocer_orders');
    localStorage.removeItem('grocer_notifications');
    setNotifications([]);
  };

  useEffect(() => {
    const handler = () => {
      if (window.innerWidth >= 1024) setSidebarOpen(false);
    };
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  return (
    <AdminContext.Provider value={{
      sidebarOpen,
      setSidebarOpen,
      products,
      setProducts,
      orders,
      setOrders,
      notifications,
      markNotificationRead,
      unreadCount,
      resetToDefaults,
    }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextType {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
