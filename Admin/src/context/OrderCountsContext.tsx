import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { ORDER_STATUSES, orderApi, type OrderStatus } from '../services/orderService';

interface OrderCountsContextType {
  counts: Partial<Record<OrderStatus, number>>;
  ready: boolean;
  total: number;
  refresh: () => Promise<void>;
}

const OrderCountsContext = createContext<OrderCountsContextType | null>(null);

export function OrderCountsProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isAdmin, hasPermission } = useAuth();
  const location = useLocation();
  const canView = isAuthenticated && (isAdmin || hasPermission('orders.view'));
  const [counts, setCounts] = useState<Partial<Record<OrderStatus, number>>>({});
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!canView) {
      setCounts({});
      setReady(false);
      return;
    }
    try {
      const res = await orderApi.list({ page: 1, limit: 1 });
      if (res.success) {
        setCounts(res.statusCounts ?? {});
        setReady(true);
      }
    } catch {
      // Keep the last known counts if the request fails.
    }
  }, [canView]);

  useEffect(() => {
    refresh();
  }, [refresh, location.pathname]);

  useEffect(() => {
    if (!canView) return;
    const onFocus = () => {
      refresh();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [canView, refresh]);

  const total = useMemo(
    () => ORDER_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0),
    [counts],
  );

  const value = useMemo(() => ({ counts, ready, total, refresh }), [counts, ready, total, refresh]);

  return <OrderCountsContext.Provider value={value}>{children}</OrderCountsContext.Provider>;
}

export function useOrderCounts() {
  const ctx = useContext(OrderCountsContext);
  if (!ctx) throw new Error('useOrderCounts must be used within OrderCountsProvider');
  return ctx;
}
