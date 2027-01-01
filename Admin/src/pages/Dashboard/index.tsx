import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Download, Calendar } from 'lucide-react';
import StatsCard from '../../components/dashboard/StatsCard';
import OrderSourcesChart from '../../components/dashboard/OrderSourcesChart';
import StockLevelChart from '../../components/dashboard/StockLevelChart';
import DeliveryTracking from '../../components/dashboard/DeliveryTracking';
import StockOverviewTable from '../../components/dashboard/StockOverviewTable';
import { exportToCSV } from '../../utils/exportCSV';
import { useAuth } from '../../context/AuthContext';
import { useOrderCounts } from '../../context/OrderCountsContext';
import { orderApi, type OrderStatus } from '../../services/orderService';

const dateFilters = ['Today', 'Yesterday', 'This Week', 'This Month', 'Last Month'] as const;

function rangeFor(filter: (typeof dateFilters)[number]) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  if (filter === 'Yesterday') {
    start.setDate(start.getDate() - 1);
    end.setDate(end.getDate() - 1);
  } else if (filter === 'This Week') {
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
  } else if (filter === 'This Month') {
    start.setDate(1);
  } else if (filter === 'Last Month') {
    start.setMonth(start.getMonth() - 1, 1);
    end.setDate(0);
  }

  return { from: start.toISOString(), to: end.toISOString() };
}

export default function Dashboard() {
  const { user, isAdmin, hasPermission } = useAuth();
  const displayName = user?.name ?? 'Admin';
  const { counts, total, ready } = useOrderCounts();
  const [dateFilter, setDateFilter] = useState<(typeof dateFilters)[number]>('This Month');
  const [dateDropdown, setDateDropdown] = useState(false);
  const [rangeCounts, setRangeCounts] = useState<Partial<Record<OrderStatus, number>>>({});
  const [rangeTotal, setRangeTotal] = useState(0);
  const canViewOrders = isAdmin || hasPermission('orders.view');

  useEffect(() => {
    if (!canViewOrders) return;
    const { from, to } = rangeFor(dateFilter);
    orderApi.list({ page: 1, limit: 1, from, to }).then((res) => {
      if (!res.success) return;
      setRangeCounts(res.statusCounts ?? {});
      setRangeTotal(res.pagination.total);
    }).catch(() => {
      setRangeCounts({});
      setRangeTotal(0);
    });
  }, [canViewOrders, dateFilter]);

  const stats = useMemo(() => {
    const source = canViewOrders ? rangeCounts : counts;
    const pending = (source.PENDING ?? 0) + (source.CONFIRMED ?? 0) + (source.PROCESSING ?? 0) + (source.PACKED ?? 0);
    return [
      { title: 'Total Orders', value: String(canViewOrders ? rangeTotal : total), percentage: '', isPositive: true, color: '#167A45', iconBg: '#EFFAF3', icon: 'ShoppingCart', isHighlighted: false },
      { title: 'Orders Completed', value: String(source.DELIVERED ?? 0), percentage: '', isPositive: true, color: '#22C55E', iconBg: '#F0FDF4', icon: 'CheckCircle', isHighlighted: false },
      { title: 'Orders Cancelled', value: String(source.CANCELLED ?? 0), percentage: '', isPositive: false, color: '#EF4444', iconBg: '#FEF2F2', icon: 'XCircle', isHighlighted: false },
      { title: 'Orders Pending', value: String(pending + (source.OUT_FOR_DELIVERY ?? 0)), percentage: '', isPositive: true, color: '#FACC15', iconBg: 'rgba(255,255,255,0.2)', icon: 'Clock', isHighlighted: true },
    ];
  }, [canViewOrders, counts, rangeCounts, rangeTotal, total]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning !' : hour < 17 ? 'Good Afternoon !' : 'Good Evening !';

  const exportDashboard = () => {
    exportToCSV(
      stats.map((card) => ({ Metric: card.title, Value: card.value, Period: dateFilter })),
      'dashboard-summary',
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs text-subtext">Hello {displayName}</p>
          <h1 className="text-xl font-bold text-maintext">{greeting}</h1>
          {!ready && canViewOrders ? <p className="text-xs text-subtext mt-1">Loading live order counts…</p> : null}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              onClick={() => setDateDropdown(!dateDropdown)}
              className="flex items-center gap-2 px-3 py-2 text-xs text-maintext border border-border rounded-lg bg-white hover:bg-gray-50 transition-colors shadow-card"
            >
              <Calendar size={13} className="text-subtext" />
              {dateFilter}
              <ChevronDown size={12} className="text-subtext" />
            </button>
            {dateDropdown && (
              <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-lg shadow-dropdown border border-border z-20">
                {dateFilters.map(f => (
                  <button
                    key={f}
                    onClick={() => { setDateFilter(f); setDateDropdown(false); }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-50 transition-colors ${f === dateFilter ? 'text-primary-600 font-medium' : 'text-maintext'}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={exportDashboard}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors shadow-card"
          >
            <Download size={13} />
            Export
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 grid grid-cols-2 gap-4">
          {stats.map((card, i) => (
            <StatsCard key={i} {...card} />
          ))}
        </div>
        <div className="xl:col-span-1">
          <OrderSourcesChart />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <StockLevelChart />
        </div>
        <div className="xl:col-span-1">
          <DeliveryTracking />
        </div>
      </div>

      <StockOverviewTable />
    </div>
  );
}
