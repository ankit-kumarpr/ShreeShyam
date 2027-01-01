import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateTime, orderApi, type OrderSummary } from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';

export default function DeliveryTracking() {
  const { isAdmin, hasPermission } = useAuth();
  const canView = isAdmin || hasPermission('orders.view');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canView) return;
    orderApi.list({ page: 1, limit: 5, orderStatus: 'OUT_FOR_DELIVERY' }).then((res) => {
      if (!res.success) throw new Error(res.message || 'Could not load deliveries');
      setOrders(res.data);
      setError('');
    }).catch((err) => setError(err instanceof Error ? err.message : 'Could not load deliveries'));
  }, [canView]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-card p-4 h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-maintext">Out for Delivery</h3>
        <Link to="/dashboard/orders/out-for-delivery" className="text-xs text-primary-600">View all</Link>
      </div>
      {error ? <p className="text-xs text-red-500 mb-3">{error}</p> : null}
      {!canView ? <p className="text-xs text-subtext">You do not have permission to view orders.</p> : null}
      {canView && !orders.length && !error ? (
        <p className="text-xs text-subtext">No orders are currently out for delivery.</p>
      ) : null}
      <div className="space-y-3">
        {orders.map((order) => (
          <Link key={order.id} to={`/dashboard/orders/${order.id}`} className="block border border-border rounded-lg p-3 hover:bg-gray-50">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-maintext">{order.orderNumber}</p>
              <span className="text-[10px] text-primary-600">Out for delivery</span>
            </div>
            <div className="flex items-center gap-1 mt-1">
              <MapPin size={10} className="text-primary-600" />
              <p className="text-xs text-subtext truncate">{order.customer.name}</p>
            </div>
            <p className="text-[10px] text-subtext mt-1">{formatDateTime(order.createdAt)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
