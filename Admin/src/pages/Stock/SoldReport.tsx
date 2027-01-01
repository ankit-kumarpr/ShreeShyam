import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { warehouseApi, type SoldRow, type Warehouse } from '../../services/warehouseService';

const LIMIT = 10;

export default function SoldReportPage() {
  const [rows, setRows] = useState<SoldRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    try {
      const [reportRes, warehouseRes] = await Promise.all([
        warehouseApi.report({
          search: debouncedSearch || undefined,
          warehouse: location || undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
          page,
          limit: LIMIT,
        }),
        warehouseApi.list({ page: 1, limit: 100, status: 'ACTIVE' }),
      ]);
      if (!reportRes.success) throw new Error(reportRes.message);
      setRows(reportRes.data.sold);
      setTotal(reportRes.pagination.total);
      if (warehouseRes.success) setWarehouses(warehouseRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load sold report');
    }
  }, [debouncedSearch, location, fromDate, toDate, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, location, fromDate, toDate]);

  return (
    <div>
      <PageHeader title="Sold Report" subtitle="Kis warehouse se kaunsa product kitna bika, aur kitna stock bacha." />

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product or SKU" className="w-full sm:w-64" />
          <select value={location} onChange={e => setLocation(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All warehouses</option>
            {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg" />
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-subtext">
              <tr>
                <th className="text-left px-4 py-3">Sr. No.</th>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-left px-4 py-3">Warehouse</th>
                <th className="text-right px-4 py-3">Sold</th>
                <th className="text-right px-4 py-3">Returned</th>
                <th className="text-right px-4 py-3">Net sold</th>
                <th className="text-right px-4 py-3">Stock left</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={8}>No sale yet for this filter.</td></tr>
              ) : rows.map((row, index) => (
                <tr key={`${row.variantId}-${row.warehouseId || 'production'}`} className="border-t border-border">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + index + 1}</td>
                  <td className="px-4 py-3 font-medium text-maintext">{row.productName} · {row.variantName}</td>
                  <td className="px-4 py-3">{row.sku}</td>
                  <td className="px-4 py-3">{row.warehouseName}</td>
                  <td className="px-4 py-3 text-right">{row.sold}</td>
                  <td className="px-4 py-3 text-right">{row.returned}</td>
                  <td className="px-4 py-3 text-right">{row.netSold}</td>
                  <td className="px-4 py-3 text-right">{row.stockLeft}</td>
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
