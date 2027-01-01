import PlatformBadge from '../../components/common/PlatformBadge';
import { CUSTOMER_PLATFORMS, customerPlatformLabel } from '../../services/customerService';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import PageHeader from '../../components/layout/PageHeader';
import { useOrderCounts } from '../../context/OrderCountsContext';
import { useDebounce } from '../../hooks/useDebounce';
import { exportToCSV } from '../../utils/exportCSV';
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  formatDateTime,
  formatINR,
  methodLabel,
  orderApi,
  orderError,
  statusLabel,
  type OrderStatus,
  type OrderSummary,
} from '../../services/orderService';

const LIMIT = 10;
const selectClass =
  'px-2.5 py-2 text-xs bg-white border border-border rounded-lg text-maintext focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500';

const STATUS_VIEWS: { status: OrderStatus | ''; slug: string; label: string }[] = [
  { status: '', slug: '', label: 'All Orders' },
  { status: 'PENDING', slug: 'pending', label: 'Pending' },
  { status: 'CONFIRMED', slug: 'confirmed', label: 'Confirmed' },
  { status: 'PROCESSING', slug: 'processing', label: 'Processing' },
  { status: 'PACKED', slug: 'packed', label: 'Packed' },
  { status: 'OUT_FOR_DELIVERY', slug: 'out-for-delivery', label: 'Out for Delivery' },
  { status: 'DELIVERED', slug: 'delivered', label: 'Delivered' },
  { status: 'CANCELLED', slug: 'cancelled', label: 'Cancelled' },
];

const pathFor = (slug: string) => (slug ? `/dashboard/orders/${slug}` : '/dashboard/orders');

export default function Orders() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh: refreshOrderCounts } = useOrderCounts();
  const [params, setParams] = useSearchParams();
  const view = STATUS_VIEWS.find(item => pathFor(item.slug) === location.pathname) ?? STATUS_VIEWS[0];
  const [search, setSearch] = useState(params.get('search') ?? '');
  const debouncedSearch = useDebounce(search.trim(), 350);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [counts, setCounts] = useState<Partial<Record<OrderStatus, number>>>({});
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1, limit: LIMIT });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const filters = {
    search: params.get('search') ?? '',
    paymentStatus: params.get('paymentStatus') ?? '',
    paymentMethod: params.get('paymentMethod') ?? '',
    platform: params.get('platform') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    page: Number(params.get('page')) || 1,
  };
  const queryKey = params.toString();

  const update = useCallback(
    (changes: Record<string, string | number>) => {
      setParams(
        prev => {
          const next = new URLSearchParams(prev);
          next.delete('orderStatus');
          Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)));
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  useEffect(() => {
    const legacy = params.get('orderStatus');
    if (!legacy) return;
    const match = STATUS_VIEWS.find(item => item.status === legacy);
    const next = new URLSearchParams(params);
    next.delete('orderStatus');
    navigate({ pathname: match ? pathFor(match.slug) : '/dashboard/orders', search: next.toString() }, { replace: true });
  }, [navigate, params]);

  useEffect(() => {
    if (debouncedSearch !== (params.get('search') ?? '')) update({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, update]);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const current = Object.fromEntries(new URLSearchParams(queryKey));
    setLoading(true);
    setError('');
    try {
      const res = await orderApi.list({
        search: current.search,
        paymentStatus: current.paymentStatus,
        paymentMethod: current.paymentMethod,
        platform: current.platform,
        from: current.from ? new Date(`${current.from}T00:00:00`).toISOString() : undefined,
        to: current.to ? new Date(`${current.to}T23:59:59.999`).toISOString() : undefined,
        orderStatus: view.status || undefined,
        page: Number(current.page) || 1,
        limit: LIMIT,
      });
      if (id !== requestId.current) return;
      if (!res.success) throw new Error(orderError(res, 'Failed to load orders'));
      setOrders(res.data);
      setPagination(res.pagination);
      setCounts(res.statusCounts ?? {});
      refreshOrderCounts();
    } catch (err) {
      if (id === requestId.current) setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [queryKey, view.status, refreshOrderCounts]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = () => {
    if (!orders.length) return toast.error('No orders to export');
    exportToCSV(
      orders.map(o => ({
        'Order Number': o.orderNumber,
        Customer: o.customer.name,
        Phone: o.customer.phone,
        Date: formatDateTime(o.createdAt),
        'Grand Total': o.grandTotal,
        'Payment Method': methodLabel(o.paymentMethod),
        'Payment Status': statusLabel(o.paymentStatus),
        'Order Status': statusLabel(o.orderStatus),
        Source: customerPlatformLabel(o.placedFrom),
      })),
      view.slug ? `orders-${view.slug}` : 'orders',
    );
    toast.success('Current page exported to CSV');
  };

  const hasFilters = Boolean(filters.search || filters.paymentStatus || filters.paymentMethod || filters.platform || filters.from || filters.to);
  const start = pagination.total ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const end = Math.min(pagination.page * pagination.limit, pagination.total);
  const allCount = ORDER_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
  const countOf = (status: OrderStatus | '') => (status ? counts[status] ?? 0 : allCount);

  const goTo = (slug: string) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    next.delete('orderStatus');
    navigate({ pathname: pathFor(slug), search: next.toString() });
  };

  return (
    <div>
      <PageHeader
        title={view.status ? `${view.label} Orders` : 'Orders'}
        subtitle={view.status ? `Orders currently marked ${view.label}` : 'Manage all customer orders'}
        actions={
          <>
            <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <button onClick={handleExport} className="px-3 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">
              Export CSV
            </button>
          </>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex gap-1 overflow-x-auto px-4 pt-3 border-b border-border">
          {STATUS_VIEWS.map(item => {
            const active = item.slug === view.slug;
            return (
              <button
                key={item.label}
                onClick={() => goTo(item.slug)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  active ? 'border-primary-600 text-primary-600' : 'border-transparent text-subtext hover:text-maintext'
                }`}
              >
                {item.label}
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-primary-50 text-primary-600' : 'bg-gray-100 text-subtext'}`}>
                  {countOf(item.status)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Order no, name, phone or email" className="w-full sm:w-64" />
          <select aria-label="Payment status" className={selectClass} value={filters.paymentStatus} onChange={e => update({ paymentStatus: e.target.value })}>
            <option value="">All payment statuses</option>
            {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
          <select aria-label="Payment method" className={selectClass} value={filters.paymentMethod} onChange={e => update({ paymentMethod: e.target.value })}>
            <option value="">All payment methods</option>
            {PAYMENT_METHODS.map(m => <option key={m} value={m}>{methodLabel(m)}</option>)}
          </select>
          <select aria-label="Order source" className={selectClass} value={filters.platform} onChange={e => update({ platform: e.target.value })}>
            <option value="">All sources</option>
            {CUSTOMER_PLATFORMS.map(p => <option key={p} value={p}>{customerPlatformLabel(p)}</option>)}
          </select>
          <input type="date" aria-label="From date" className={selectClass} value={filters.from} max={filters.to || undefined} onChange={e => update({ from: e.target.value })} />
          <input type="date" aria-label="To date" className={selectClass} value={filters.to} min={filters.from || undefined} onChange={e => update({ to: e.target.value })} />
          {hasFilters && (
            <button
              onClick={() => {
                setSearch('');
                setParams({}, { replace: true });
              }}
              className="px-2 py-2 text-xs font-medium text-primary-600 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                {['Sr. No.', 'Order No', 'Customer', 'Phone', 'Date', 'Grand Total', 'Payment Method', 'Payment Status', 'Order Status', 'Source', ''].map((h, i) => (
                  <th key={i} className="text-left px-3 first:px-4 py-3 font-medium text-subtext whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && !orders.length ? (
                <tr><td colSpan={11} className="text-center py-10 text-subtext">Loading orders...</td></tr>
              ) : error ? (
                <tr>
                  <td colSpan={11} className="text-center py-10">
                    <p className="text-red-600 mb-2">{error}</p>
                    <button onClick={load} className="text-primary-600 font-medium hover:underline">Try again</button>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-10 text-subtext">
                    {hasFilters ? 'No orders match these filters' : view.status ? `No ${view.label.toLowerCase()} orders` : 'No orders yet'}
                  </td>
                </tr>
              ) : (
                orders.map((order, index) => (
                  <tr
                    key={order.id}
                    onClick={() => navigate(`/dashboard/orders/${order.id}`)}
                    className={`border-b border-border last:border-0 hover:bg-gray-50 transition-colors cursor-pointer ${loading ? 'opacity-60' : ''}`}
                  >
                    <td className="px-4 py-3 text-subtext whitespace-nowrap">{start + index}</td>
                    <td className="px-3 py-3 font-mono font-medium text-primary-600 whitespace-nowrap">{order.orderNumber}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-maintext">{order.customer.name}</p>
                      <p className="text-[11px] text-subtext">{order.customer.customerCode}</p>
                    </td>
                    <td className="px-3 py-3 text-maintext whitespace-nowrap">{order.customer.phone}</td>
                    <td className="px-3 py-3 text-subtext whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
                    <td className="px-3 py-3 font-semibold text-maintext whitespace-nowrap">{formatINR(order.grandTotal)}</td>
                    <td className="px-3 py-3 text-maintext whitespace-nowrap">{methodLabel(order.paymentMethod)}</td>
                    <td className="px-3 py-3"><StatusBadge status={statusLabel(order.paymentStatus)} /></td>
                    <td className="px-3 py-3 whitespace-nowrap"><StatusBadge status={statusLabel(order.orderStatus)} /></td>
                    <td className="px-3 py-3"><PlatformBadge platform={order.placedFrom} /></td>
                    <td className="px-3 py-3">
                      <Link to={`/dashboard/orders/${order.id}`} onClick={e => e.stopPropagation()} className="text-primary-600 hover:underline font-medium">View</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Showing {start}–{end} of {pagination.total} orders</span>
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.pages}
            onNext={() => update({ page: pagination.page + 1 })}
            onPrev={() => update({ page: pagination.page - 1 })}
            canGoNext={pagination.page < pagination.pages}
            canGoPrev={pagination.page > 1}
          />
        </div>
      </div>
    </div>
  );
}
