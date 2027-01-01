import { useEffect, useState } from 'react';
import { warehouseApi, type StockRow } from '../../services/warehouseService';
import StatusBadge from '../common/StatusBadge';
import SearchInput from '../common/SearchInput';
import Pagination from '../common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { useAuth } from '../../context/AuthContext';

const LIMIT = 8;

function stockStatus(row: StockRow) {
  if (row.available <= 0) return 'Needs Reordering';
  if (row.available <= row.lowStockThreshold) return 'Low Stock';
  return 'In Stock';
}

export default function StockOverviewTable() {
  const { isAdmin } = useAuth();
  const canView = isAdmin;
  const [rows, setRows] = useState<StockRow[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  useEffect(() => {
    if (!canView) return;
    warehouseApi.stock({ page, limit: LIMIT, search: debouncedSearch || undefined }).then((res) => {
      if (!res.success) throw new Error(res.message);
      setRows(res.data);
      setTotal(res.pagination.total);
      setError('');
    }).catch((err) => setError(err instanceof Error ? err.message : 'Could not load stock'));
  }, [canView, page, debouncedSearch]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
        <span className="text-sm font-semibold text-maintext">Current Stock Overview</span>
        <div className="flex items-center gap-2">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search..." className="w-44" />
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onNext={() => setPage((value) => Math.min(totalPages, value + 1))}
            onPrev={() => setPage((value) => Math.max(1, value - 1))}
            canGoNext={page < totalPages}
            canGoPrev={page > 1}
          />
        </div>
      </div>
      {error ? <p className="px-4 py-3 text-xs text-red-500">{error}</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-[#F9FCFA]">
              <th className="text-left px-4 py-3 font-medium text-subtext">Product</th>
              <th className="text-left px-3 py-3 font-medium text-subtext">SKU</th>
              <th className="text-left px-3 py-3 font-medium text-subtext">Location</th>
              <th className="text-left px-3 py-3 font-medium text-subtext">Available</th>
              <th className="text-left px-3 py-3 font-medium text-subtext">Threshold</th>
              <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
            </tr>
          </thead>
          <tbody>
            {!canView ? (
              <tr><td colSpan={6} className="text-center py-8 text-subtext">You do not have permission to view stock.</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-8 text-subtext">No stock rows found</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-maintext">{row.productName} · {row.variantName}</td>
                  <td className="px-3 py-3 text-maintext">{row.sku}</td>
                  <td className="px-3 py-3 text-maintext">{row.warehouseName}</td>
                  <td className="px-3 py-3 text-maintext">{row.available}</td>
                  <td className="px-3 py-3 text-maintext">{row.lowStockThreshold}</td>
                  <td className="px-3 py-3"><StatusBadge status={stockStatus(row)} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
