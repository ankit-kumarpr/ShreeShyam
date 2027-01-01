import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { warehouseApi, type StockMovementRow, type Warehouse } from '../../services/warehouseService';

const LIMIT = 10;

const movementLabel: Record<StockMovementRow['type'], string> = {
  PRODUCTION_IN: 'New stock',
  TRANSFER: 'Moved',
  ORDER_DEDUCT: 'Sold',
  ORDER_RELEASE: 'Returned',
  ADJUST: 'Corrected',
};

export default function StockHistoryPage() {
  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [historyType, setHistoryType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    try {
      const [historyRes, warehouseRes] = await Promise.all([
        warehouseApi.movements({
          search: debouncedSearch || undefined,
          warehouse: location || undefined,
          type: historyType || undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
          page,
          limit: LIMIT,
        }),
        warehouseApi.list({ page: 1, limit: 100, status: 'ACTIVE' }),
      ]);
      if (!historyRes.success) throw new Error(historyRes.message);
      setRows(historyRes.data);
      setTotal(historyRes.pagination.total);
      if (warehouseRes.success) setWarehouses(warehouseRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load stock history');
    }
  }, [debouncedSearch, location, historyType, fromDate, toDate, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, location, historyType, fromDate, toDate]);

  return (
    <div>
      <PageHeader title="Stock History" subtitle="Naya stock, warehouse move, sale aur return yahan dikhega." />

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product, SKU or order" className="w-full sm:w-64" />
          <select value={location} onChange={e => setLocation(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All locations</option>
            <option value="production">Production</option>
            {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select value={historyType} onChange={e => setHistoryType(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All history</option>
            <option value="PRODUCTION_IN">New stock</option>
            <option value="TRANSFER">Moved</option>
            <option value="ORDER_DEDUCT">Sold</option>
            <option value="ORDER_RELEASE">Returned</option>
          </select>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg" />
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-subtext">
              <tr>
                <th className="text-left px-4 py-3">Sr. No.</th>
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-left px-4 py-3">Type</th>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-right px-4 py-3">Qty</th>
                <th className="text-left px-4 py-3">From</th>
                <th className="text-left px-4 py-3">To</th>
                <th className="text-left px-4 py-3">Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={8}>No stock history for this filter.</td></tr>
              ) : rows.map((row, index) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + index + 1}</td>
                  <td className="px-4 py-3">{new Date(row.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3">{movementLabel[row.type]}</td>
                  <td className="px-4 py-3">{row.productName} · {row.sku}</td>
                  <td className="px-4 py-3 text-right">{row.quantity}</td>
                  <td className="px-4 py-3">{row.from}</td>
                  <td className="px-4 py-3">{row.to}</td>
                  <td className="px-4 py-3 text-subtext">{row.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-3 flex justify-end">
          <Pagination currentPage={page} totalPages={totalPages} onPrev={() => setPage(p => Math.max(1, p - 1))} onNext={() => setPage(p => Math.min(totalPages, p + 1))} canGoPrev={page > 1} canGoNext={page < totalPages} total={total} startIndex={total ? (page - 1) * LIMIT + 1 : 0} endIndex={Math.min(page * LIMIT, total)} />
        </div>
      </section>
    </div>
  );
}
