import { useEffect, useMemo, useState } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import { exportToCSV } from '../../utils/exportCSV';
import { formatINR, orderApi, type OrderSummary } from '../../services/orderService';
import { warehouseApi, type SoldRow } from '../../services/warehouseService';
import { useAuth } from '../../context/AuthContext';

const dateRanges = ['This Week', 'This Month', 'Last 3 Months', 'This Year'] as const;

function rangeFor(filter: (typeof dateRanges)[number]) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (filter === 'This Week') {
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
  } else if (filter === 'This Month') {
    start.setDate(1);
  } else if (filter === 'Last 3 Months') {
    start.setMonth(start.getMonth() - 3);
  } else {
    start.setMonth(0, 1);
  }
  return { from: start.toISOString(), to: now.toISOString() };
}

export default function Reports() {
  const { isAdmin, hasPermission } = useAuth();
  const canViewOrders = isAdmin || hasPermission('orders.view');
  const [dateRange, setDateRange] = useState<(typeof dateRanges)[number]>('This Month');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [sold, setSold] = useState<SoldRow[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const { from, to } = rangeFor(dateRange);
    const load = async () => {
      try {
        if (canViewOrders) {
          const res = await orderApi.list({ page: 1, limit: 100, from, to });
          if (!res.success) throw new Error(res.message || 'Could not load orders');
          setOrders(res.data);
          setTotalOrders(res.pagination.total);
        }
        if (isAdmin) {
          const report = await warehouseApi.report({ page: 1, limit: 10 });
          if (report.success) setSold(report.data.sold);
        }
        setError('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load reports');
      }
    };
    load();
  }, [canViewOrders, dateRange, isAdmin]);

  const paidOrders = orders.filter((order) => order.paymentStatus === 'PAID');
  const revenue = paidOrders.reduce((sum, order) => sum + order.grandTotal, 0);
  const cancelled = orders.filter((order) => order.orderStatus === 'CANCELLED').length;

  const chartData = useMemo(() => {
    const buckets = new Map<string, { label: string; revenue: number; orders: number }>();
    orders.forEach((order) => {
      const date = new Date(order.createdAt);
      const label = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const current = buckets.get(label) || { label, revenue: 0, orders: 0 };
      current.orders += 1;
      if (order.paymentStatus === 'PAID') current.revenue += order.grandTotal;
      buckets.set(label, current);
    });
    return [...buckets.values()];
  }, [orders]);

  const handleExport = () => {
    exportToCSV(orders.map((order) => ({
      Order: order.orderNumber,
      Customer: order.customer.name,
      Status: order.orderStatus,
      Payment: order.paymentStatus,
      Total: order.grandTotal,
      Created: order.createdAt,
    })), 'sales-report');
    toast.success('Report exported to CSV');
  };

  const statCards = [
    { label: 'Paid revenue in sample', value: formatINR(revenue) },
    { label: 'Orders in range', value: String(totalOrders) },
    { label: 'Avg. paid order', value: formatINR(paidOrders.length ? revenue / paidOrders.length : 0) },
    { label: 'Cancelled in sample', value: String(cancelled) },
  ];

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle={totalOrders > orders.length ? `Showing the latest ${orders.length} of ${totalOrders} orders in this range` : 'Live orders from the store'}
        actions={
          <>
            <select value={dateRange} onChange={e => setDateRange(e.target.value as (typeof dateRanges)[number])} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              {dateRanges.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <button onClick={handleExport} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
              <Download size={13} /> Export CSV
            </button>
          </>
        }
      />

      {error ? <p className="text-xs text-red-500 mb-4">{error}</p> : null}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {statCards.map(card => (
          <div key={card.label} className="bg-white rounded-xl p-4 border border-border shadow-card">
            <p className="text-xs text-subtext mb-1">{card.label}</p>
            <p className="text-xl font-bold text-maintext">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-border shadow-card p-4 mb-5">
        <h3 className="text-sm font-semibold text-maintext mb-4">Paid Revenue</h3>
        <div className="h-56">
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#167A45" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#167A45" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F4F8F5" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#7A8A80' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#7A8A80' }} axisLine={false} tickLine={false} width={70} tickFormatter={v => formatINR(Number(v))} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #E3ECE6' }} formatter={(v: number) => [formatINR(v), 'Revenue']} />
                <Area type="monotone" dataKey="revenue" stroke="#167A45" strokeWidth={2} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-subtext pt-16 text-center">No orders in this range.</p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border shadow-card p-4 mb-5">
        <h3 className="text-sm font-semibold text-maintext mb-4">Order Volume</h3>
        <div className="h-48">
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barSize={12}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F4F8F5" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#7A8A80' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#7A8A80' }} axisLine={false} tickLine={false} width={30} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #E3ECE6' }} />
                <Bar dataKey="orders" fill="#167A45" radius={[3, 3, 0, 0]} name="Orders" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-xs text-subtext pt-12 text-center">No orders in this range.</p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border shadow-card p-4">
        <h3 className="text-sm font-semibold text-maintext mb-4">Top Sold Products</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left pb-3 font-medium text-subtext">#</th>
                <th className="text-left pb-3 font-medium text-subtext">Product</th>
                <th className="text-left pb-3 font-medium text-subtext">Units Sold</th>
                <th className="text-left pb-3 font-medium text-subtext">Stock Left</th>
              </tr>
            </thead>
            <tbody>
              {sold.length === 0 ? (
                <tr><td colSpan={4} className="py-6 text-center text-subtext">{isAdmin ? 'No sold products yet.' : 'Stock reports are available to admins.'}</td></tr>
              ) : sold.map((row, i) => (
                <tr key={`${row.variantId}-${row.warehouseId}`} className="border-b border-border last:border-0">
                  <td className="py-3 text-subtext">{i + 1}</td>
                  <td className="py-3 font-medium text-maintext">{row.productName} · {row.variantName}</td>
                  <td className="py-3 text-maintext">{row.netSold}</td>
                  <td className="py-3 font-semibold text-maintext">{row.stockLeft}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
