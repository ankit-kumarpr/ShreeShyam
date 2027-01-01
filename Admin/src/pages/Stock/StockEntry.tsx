import { useCallback, useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import Modal from '../../components/common/Modal';
import { useDebounce } from '../../hooks/useDebounce';
import { warehouseApi, type StockMovementRow, type VariantOption } from '../../services/warehouseService';

const LIMIT = 10;
const inputClass = 'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

export default function StockEntryPage() {
  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [variants, setVariants] = useState<VariantOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [variantId, setVariantId] = useState('');
  const [addQty, setAddQty] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editRow, setEditRow] = useState<StockMovementRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<StockMovementRow | null>(null);
  const [editQty, setEditQty] = useState(1);
  const [editNote, setEditNote] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await warehouseApi.movements({
        type: 'PRODUCTION_IN',
        search: debouncedSearch || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: LIMIT,
      });
      if (!res.success) throw new Error(res.message);
      setRows(res.data);
      setTotal(res.pagination.total);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load stock entries');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, fromDate, toDate, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, fromDate, toDate]);
  useEffect(() => {
    warehouseApi.variants('').then(res => {
      if (res.success) setVariants(res.data);
    }).catch(() => {});
  }, []);

  const addStock = async () => {
    if (!variantId) return toast.error('Select a product');
    if (!Number.isInteger(Number(addQty)) || Number(addQty) < 1) return toast.error('Quantity must be a whole number greater than 0');
    setSaving(true);
    try {
      const res = await warehouseApi.addProduction({ variantId, quantity: Number(addQty), note });
      if (!res.success) throw new Error(res.message || 'Could not add stock');
      toast.success('New stock added to Production');
      setAddQty(1);
      setNote('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add stock');
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editRow) return;
    if (!Number.isInteger(Number(editQty)) || Number(editQty) < 1) return toast.error('Quantity must be a whole number greater than 0');
    setSaving(true);
    try {
      const res = await warehouseApi.updateMovement(editRow.id, { quantity: Number(editQty), note: editNote });
      if (!res.success) throw new Error(res.message || 'Could not update stock entry');
      toast.success('Stock entry updated');
      setEditRow(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update stock entry');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteRow) return;
    setSaving(true);
    try {
      const res = await warehouseApi.deleteMovement(deleteRow.id);
      if (!res.success) throw new Error(res.message || 'Could not delete stock entry');
      toast.success('Stock entry deleted');
      setDeleteRow(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete stock entry');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Stock Entry" subtitle="Naya maal aaye tab yahan add karo. Galat entry ho to table se edit ya delete kar sakte ho." />

      <section className="bg-white rounded-xl border border-border shadow-card p-5 mb-4">
        <h3 className="text-sm font-semibold text-maintext">Add new stock</h3>
        <p className="text-xs text-subtext mt-1 mb-3">Ye total stock badhata hai. Warehouse me bhejna Assign Stock page se hoga.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Product</label>
            <select className={inputClass} value={variantId} onChange={e => setVariantId(e.target.value)}>
              <option value="">Select product</option>
              {variants.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Quantity</label>
            <input className={inputClass} type="number" min={1} value={addQty} onChange={e => setAddQty(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelClass}>Note</label>
            <input className={inputClass} value={note} onChange={e => setNote(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <button onClick={addStock} disabled={saving} className="mt-3 h-10 px-4 text-xs font-semibold bg-primary-600 text-white rounded-lg disabled:opacity-60">Add stock</button>
      </section>

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product or SKU" className="w-full sm:w-64" />
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg" />
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-subtext">
              <tr>
                <th className="text-left px-4 py-3">Sr. No.</th>
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-right px-4 py-3">Qty</th>
                <th className="text-left px-4 py-3">Note</th>
                <th className="text-left px-4 py-3">Added by</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={8}>Loading stock entries...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={8}>No stock entries for this filter.</td></tr>
              ) : rows.map((row, index) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + index + 1}</td>
                  <td className="px-4 py-3">{new Date(row.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium text-maintext">{row.productName} · {row.variantName}</td>
                  <td className="px-4 py-3">{row.sku}</td>
                  <td className="px-4 py-3 text-right">{row.quantity}</td>
                  <td className="px-4 py-3 text-subtext">{row.note || '—'}</td>
                  <td className="px-4 py-3">{row.actorName || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => { setEditRow(row); setEditQty(row.quantity); setEditNote(row.note || ''); }} className="p-1.5 rounded hover:bg-primary-50 text-primary-600"><Pencil size={13} /></button>
                      <button onClick={() => setDeleteRow(row)} className="p-1.5 rounded hover:bg-red-50 text-red-500"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-3 flex justify-end">
          <Pagination currentPage={page} totalPages={totalPages} onPrev={() => setPage(p => Math.max(1, p - 1))} onNext={() => setPage(p => Math.min(totalPages, p + 1))} canGoPrev={page > 1} canGoNext={page < totalPages} total={total} startIndex={total ? (page - 1) * LIMIT + 1 : 0} endIndex={Math.min(page * LIMIT, total)} />
        </div>
      </section>

      <Modal isOpen={!!editRow} onClose={() => setEditRow(null)} title="Edit stock entry" size="sm">
        <div className="space-y-3">
          <div>
            <label className={labelClass}>Quantity</label>
            <input className={inputClass} type="number" min={1} value={editQty} onChange={e => setEditQty(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelClass}>Note</label>
            <input className={inputClass} value={editNote} onChange={e => setEditNote(e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setEditRow(null)} className="px-4 py-2 text-xs border border-border rounded-lg">Cancel</button>
          <button onClick={saveEdit} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg disabled:opacity-60">Save</button>
        </div>
      </Modal>

      <Modal isOpen={!!deleteRow} onClose={() => setDeleteRow(null)} title="Delete stock entry" size="sm">
        <p className="text-sm text-maintext mb-4">Delete this stock entry of {deleteRow?.quantity} for {deleteRow?.productName}? Production me available stock hona chahiye.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteRow(null)} className="px-4 py-2 text-xs border border-border rounded-lg">Cancel</button>
          <button onClick={confirmDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg disabled:opacity-60">Delete</button>
        </div>
      </Modal>
    </div>
  );
}
