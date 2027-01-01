import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import {
  warehouseApi,
  type StockLocationTotal,
  type StockRow,
  type StockSummary,
  type Warehouse,
} from '../../services/warehouseService';

const LIMIT = 10;
const emptySummary: StockSummary = { productionStock: 0, warehouseStock: 0, totalStock: 0, sold: 0, returned: 0, netSold: 0 };

export default function WarehouseStockPage() {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [summary, setSummary] = useState<StockSummary>(emptySummary);
  const [locations, setLocations] = useState<StockLocationTotal[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    try {
      const stockParams: Record<string, string | number | undefined> = {
        search: debouncedSearch || undefined,
        page,
        limit: LIMIT,
        lowStock: lowStock ? 'true' : undefined,
      };
      if (location === 'production') stockParams.location = 'production';
      else if (location) stockParams.warehouse = location;

      const [stockRes, warehouseRes, reportRes] = await Promise.all([
        warehouseApi.stock(stockParams),
        warehouseApi.list({ page: 1, limit: 100, status: 'ACTIVE' }),
        warehouseApi.report({
          search: debouncedSearch || undefined,
          warehouse: location || undefined,
          page: 1,
          limit: LIMIT,
        }),
      ]);
      if (!stockRes.success) throw new Error(stockRes.message);
      if (!reportRes.success) throw new Error(reportRes.message);
      setRows(stockRes.data);
      setTotal(stockRes.pagination.total);
      if (warehouseRes.success) setWarehouses(warehouseRes.data);
      setSummary(reportRes.data.summary);
      setLocations(reportRes.data.locations);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load warehouse stock');
    }
  }, [debouncedSearch, location, lowStock, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, location, lowStock]);

  return (
    <div>
      <PageHeader title="Warehouse Stock" subtitle="Har warehouse me kis product ka kitna stock hai." />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        {[
          ['Production', summary.productionStock],
          ['In warehouses', summary.warehouseStock],
          ['Total stock', summary.totalStock],
          ['Sold', summary.netSold],
        ].map(([label, value]) => (
          <div key={String(label)} className="bg-white rounded-xl border border-border shadow-card p-4">
            <p className="text-[11px] text-subtext">{label}</p>
            <p className="text-lg font-semibold text-maintext mt-1">{value}</p>
          </div>
        ))}
      </div>

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product or SKU" className="w-full sm:w-64" />
          <select value={location} onChange={e => setLocation(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All locations</option>
            <option value="production">Production</option>
            {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <label className="h-9 px-3 text-xs border border-gray-400 rounded-lg flex items-center gap-2 bg-white">
            <input type="checkbox" checked={lowStock} onChange={e => setLowStock(e.target.checked)} /> Low stock only
          </label>
        </div>
        {locations.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {locations.map(item => (
              <span key={item.warehouseId || 'production'} className="px-2.5 py-1 rounded-full bg-gray-50 border border-border text-[11px] text-maintext">
                {item.warehouseName}: {item.stock} stock, {item.available} available
              </span>
            ))}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-subtext">
              <tr>
                <th className="text-left px-4 py-3">Sr. No.</th>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-left px-4 py-3">Where stock is</th>
                <th className="text-right px-4 py-3">Stock</th>
                <th className="text-right px-4 py-3">Reserved</th>
                <th className="text-right px-4 py-3">Available</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={7}>No stock rows for this filter.</td></tr>
              ) : rows.map((row, index) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + index + 1}</td>
                  <td className="px-4 py-3 font-medium text-maintext">{row.productName} · {row.variantName}</td>
                  <td className="px-4 py-3">{row.sku}</td>
                  <td className="px-4 py-3">{row.location === 'production' ? 'Production' : row.warehouseName}</td>
                  <td className="px-4 py-3 text-right">{row.stock}</td>
                  <td className="px-4 py-3 text-right">{row.reservedStock}</td>
                  <td className="px-4 py-3 text-right">{row.available}</td>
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
