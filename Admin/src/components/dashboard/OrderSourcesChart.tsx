import { useEffect, useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { orderApi, formatINR, type OrderSummary } from '../../services/orderService';
import { useAuth } from '../../context/AuthContext';

export default function OrderSourcesChart() {
  const { isAdmin, hasPermission } = useAuth();
  const canView = isAdmin || hasPermission('orders.view');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canView) return;
    orderApi.list({ page: 1, limit: 100 }).then((res) => {
      if (!res.success) throw new Error(res.message || 'Could not load orders');
      setOrders(res.data);
      setError('');
    }).catch((err) => setError(err instanceof Error ? err.message : 'Could not load orders'));
  }, [canView]);

  const data = useMemo(() => {
    const razorpay = orders.filter((order) => order.paymentMethod === 'RAZORPAY');
    const cod = orders.filter((order) => order.paymentMethod === 'COD');
    const total = orders.length || 1;
    return [
      { name: 'Razorpay', value: Math.round((razorpay.length / total) * 100), color: '#167A45', amount: formatINR(razorpay.reduce((sum, order) => sum + order.grandTotal, 0)) },
      { name: 'Cash on Delivery', value: Math.round((cod.length / total) * 100), color: '#E9A820', amount: formatINR(cod.reduce((sum, order) => sum + order.grandTotal, 0)) },
    ];
  }, [orders]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-card p-4 h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-maintext">Payment Method Overview</h3>
        <span className="text-[10px] text-subtext">Latest {orders.length} orders</span>
      </div>
      {error ? <p className="text-xs text-red-500">{error}</p> : null}
      {!canView ? <p className="text-xs text-subtext">You do not have permission to view orders.</p> : null}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative w-44 h-44 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} cx="50%" cy="50%" innerRadius={52} outerRadius={72} paddingAngle={3} dataKey="value" stroke="none">
                {data.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => [`${value}%`, '']} contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #E3ECE6' }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xl font-bold text-maintext leading-tight">{orders.length}</span>
            <span className="text-[10px] text-subtext">Orders</span>
          </div>
        </div>
        <div className="flex-1 space-y-3 w-full">
          {data.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-xs text-subtext truncate">{item.name} ({item.value}%)</span>
              </div>
              <span className="text-xs font-semibold text-maintext flex-shrink-0">{item.amount}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
