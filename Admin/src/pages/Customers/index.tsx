import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import PlatformBadge from '../../components/common/PlatformBadge';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import Drawer from '../../components/common/Drawer';
import PageHeader from '../../components/layout/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate, getInitials } from '../../utils/formatters';
import { CUSTOMER_PLATFORMS, CUSTOMER_STATUSES, customerApi, customerPlatformLabel, customerStatusLabel, type CustomerDetail, type CustomerSummary } from '../../services/customerService';
import { formatDateTime, formatINR, orderError, statusLabel } from '../../services/orderService';

const LIMIT = 10;

export default function Customers() {
  const { hasPermission } = useAuth();
  const canViewOrders = hasPermission('orders.view');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 350);
  const [status, setStatus] = useState('');
  const [platform, setPlatform] = useState('');
  const [page, setPage] = useState(1);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1, limit: LIMIT });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<CustomerSummary | null>(null);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [detailError, setDetailError] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const res = await customerApi.list({ search: debouncedSearch, status, platform, page, limit: LIMIT });
      if (id !== requestId.current) return;
      if (!res.success) throw new Error(orderError(res, 'Failed to load customers'));
      setCustomers(res.data);
      setPagination(res.pagination);
    } catch (err) {
      if (id === requestId.current) setError(err instanceof Error ? err.message : 'Failed to load customers');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [debouncedSearch, status, platform, page]);

  useEffect(() => {
    load();
  }, [load]);

  const selectedId = selected?.id;
  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    customerApi
      .getById(selectedId)
      .then(res => {
        if (!active) return;
        if (res.success) setDetail(res.data);
        else setDetailError(orderError(res, 'Failed to load customer details'));
      })
      .catch(() => active && setDetailError('Failed to load customer details'));
    return () => {
      active = false;
    };
  }, [selectedId]);

  const open = (customer: CustomerSummary) => {
    setDetail(null);
    setDetailError('');
    setSelected(customer);
  };

  const shown = detail ?? selected;
  const start = pagination.total ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const end = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Customers registered on the app and website"
        actions={
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput
            value={search}
            onChange={value => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Name, phone, email or ID"
            className="w-full sm:w-64"
          />
          <select
            aria-label="Account status"
            value={status}
            onChange={e => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 text-xs bg-white border border-border rounded-lg text-maintext focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
          >
            <option value="">All statuses</option>
            {CUSTOMER_STATUSES.map(s => <option key={s} value={s}>{customerStatusLabel(s)}</option>)}
          </select>
          <select
            aria-label="Registered from"
            value={platform}
            onChange={e => {
              setPlatform(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 text-xs bg-white border border-border rounded-lg text-maintext focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
          >
            <option value="">All sources</option>
            {CUSTOMER_PLATFORMS.map(p => <option key={p} value={p}>{customerPlatformLabel(p)}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">Customer</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Email</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Phone</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Orders</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Total Spend</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Registered</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Source</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading && !customers.length ? (
                <tr><td colSpan={9} className="text-center py-10 text-subtext">Loading customers...</td></tr>
              ) : error ? (
                <tr>
                  <td colSpan={9} className="text-center py-10">
                    <p className="text-red-600 mb-2">{error}</p>
                    <button onClick={load} className="text-primary-600 font-medium hover:underline">Try again</button>
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-10 text-subtext">{debouncedSearch || status || platform ? 'No customers match these filters' : 'No customers registered yet'}</td></tr>
              ) : (
                customers.map(c => (
                  <tr key={c.id} onClick={() => open(c)} className={`border-b border-border last:border-0 hover:bg-gray-50 transition-colors cursor-pointer ${loading ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-xs font-semibold flex-shrink-0">{getInitials(c.name)}</div>
                        <div>
                          <p className="font-medium text-maintext">{c.name}</p>
                          <p className="text-[11px] text-subtext font-mono">{c.customerId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-maintext hidden sm:table-cell">{c.email}</td>
                    <td className="px-3 py-3 text-maintext hidden md:table-cell">{c.phone}</td>
                    <td className="px-3 py-3 font-semibold text-maintext">{c.totalOrders}</td>
                    <td className="px-3 py-3 font-semibold text-maintext hidden sm:table-cell whitespace-nowrap">{formatINR(c.totalSpent)}</td>
                    <td className="px-3 py-3 text-subtext hidden lg:table-cell whitespace-nowrap">{formatDate(c.createdAt)}</td>
                    <td className="px-3 py-3"><PlatformBadge platform={c.registeredFrom} /></td>
                    <td className="px-3 py-3"><StatusBadge status={customerStatusLabel(c.accountStatus)} /></td>
                    <td className="px-3 py-3">
                      <button onClick={e => { e.stopPropagation(); open(c); }} className="text-primary-600 hover:underline font-medium">View</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Showing {start}–{end} of {pagination.total} customers</span>
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.pages}
            onNext={() => setPage(p => p + 1)}
            onPrev={() => setPage(p => Math.max(1, p - 1))}
            canGoNext={pagination.page < pagination.pages}
            canGoPrev={pagination.page > 1}
          />
        </div>
      </div>

      <Drawer isOpen={!!selected} onClose={() => setSelected(null)} title="Customer Details">
        {shown && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-xl font-bold flex-shrink-0">{getInitials(shown.name)}</div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-maintext">{shown.name}</h3>
                <p className="text-sm text-subtext break-all mb-1">{shown.email}</p>
                <div className="flex items-center gap-2">
                  <StatusBadge status={customerStatusLabel(shown.accountStatus)} />
                  <PlatformBadge platform={shown.registeredFrom} />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
              {[
                ['Customer ID', shown.customerId],
                ['Phone', shown.phone],
                ['Registered', formatDate(shown.createdAt)],
                ['Last Login', shown.lastLoginAt ? formatDateTime(shown.lastLoginAt) : '—'],
                ['Registered From', customerPlatformLabel(shown.registeredFrom)],
                ['Last Login From', shown.lastLoginFrom ? customerPlatformLabel(shown.lastLoginFrom) : '—'],
                ['Total Orders', String(shown.totalOrders)],
                ['Total Spending', formatINR(shown.totalSpent)],
                ['Avg. Order', formatINR(shown.totalOrders > 0 ? shown.totalSpent / shown.totalOrders : 0)],
                ['Last Order', shown.lastOrderAt ? formatDate(shown.lastOrderAt) : '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-subtext mb-0.5">{label}</p>
                  <p className="text-sm font-medium text-maintext">{value}</p>
                </div>
              ))}
            </div>

            {detailError && <p className="text-xs text-red-600">{detailError}</p>}
            {!detail && !detailError && <p className="text-xs text-subtext">Loading addresses and orders...</p>}

            {detail && (
              <>
                <div className="border-t border-border pt-4 space-y-2">
                  <p className="text-xs font-semibold text-maintext">Saved Addresses</p>
                  {detail.addresses.length === 0 && <p className="text-xs text-subtext">No saved addresses</p>}
                  {detail.addresses.map(a => (
                    <div key={a.id} className="border border-border rounded-lg p-3 text-xs">
                      <p className="font-medium text-maintext">
                        {a.type}{a.isDefault ? ' · Default' : ''}
                      </p>
                      <p className="text-subtext mt-1 leading-relaxed">
                        {a.houseNumber}, {a.street}, {a.area}, {a.city}, {a.state} {a.pincode}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="border-t border-border pt-4 space-y-2">
                  <p className="text-xs font-semibold text-maintext">Recent Orders</p>
                  {detail.recentOrders.length === 0 && <p className="text-xs text-subtext">No orders yet</p>}
                  {detail.recentOrders.map(o => (
                    <div key={o.id} className="flex items-center justify-between gap-2 border border-border rounded-lg p-3 text-xs">
                      <div>
                        {canViewOrders ? (
                          <Link to={`/dashboard/orders/${o.id}`} className="font-mono font-medium text-primary-600 hover:underline">{o.orderNumber}</Link>
                        ) : (
                          <span className="font-mono font-medium text-maintext">{o.orderNumber}</span>
                        )}
                        <p className="text-subtext mt-0.5">{formatDate(o.createdAt)} · {formatINR(o.grandTotal)}</p>
                      </div>
                      <StatusBadge status={statusLabel(o.orderStatus)} />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
