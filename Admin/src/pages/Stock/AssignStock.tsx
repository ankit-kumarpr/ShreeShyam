import { useCallback, useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import Modal from '../../components/common/Modal';
import { useDebounce } from '../../hooks/useDebounce';
import { warehouseApi, type StockMovementRow, type VariantOption, type Warehouse } from '../../services/warehouseService';

const LIMIT = 10;
const inputClass = 'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

const locationValue = (production: boolean, warehouseId: string | null) => (production ? 'production' : warehouseId || '');
const locationId = (value: string) => (value === 'production' || !value ? null : value);

export default function AssignStockPage() {
  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [variants, setVariants] = useState<VariantOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [variantId, setVariantId] = useState('');
  const [fromLocation, setFromLocation] = useState('production');
  const [toLocation, setToLocation] = useState('');
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editRow, setEditRow] = useState<StockMovementRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<StockMovementRow | null>(null);
  const [editFrom, setEditFrom] = useState('production');
  const [editTo, setEditTo] = useState('');
  const [editQty, setEditQty] = useState(1);
  const [editNote, setEditNote] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [movementRes, warehouseRes] = await Promise.all([
        warehouseApi.movements({
          type: 'TRANSFER',
          search: debouncedSearch || undefined,
          warehouse: warehouse || undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
          page,
          limit: LIMIT,
        }),
        warehouseApi.list({ page: 1, limit: 100, status: 'ACTIVE' }),
      ]);
      if (!movementRes.success) throw new Error(movementRes.message);
      setRows(movementRes.data);
      setTotal(movementRes.pagination.total);
      if (warehouseRes.success) setWarehouses(warehouseRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load assigned stock');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, warehouse, fromDate, toDate, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, warehouse, fromDate, toDate]);
  useEffect(() => {
    warehouseApi.variants('').then(res => {
      if (res.success) setVariants(res.data);
    }).catch(() => {});
  }, []);

  const assignStock = async () => {
    if (!variantId) return toast.error('Select a product');
    if (!toLocation) return toast.error('Select where this stock should go');
    if (fromLocation === toLocation) return toast.error('Choose two different locations');
    if (!Number.isInteger(Number(qty)) || Number(qty) < 1) return toast.error('Quantity must be a whole number greater than 0');
    setSaving(true);
    try {
      const res = await warehouseApi.transfer({
        variantId,
        fromWarehouse: locationId(fromLocation),
        toWarehouse: locationId(toLocation),
        quantity: Number(qty),
        note,
      });
      if (!res.success) throw new Error(res.message || 'Could not assign stock');
      toast.success('Stock moved. Total stock stayed the same.');
      setQty(1);
      setNote('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not assign stock');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (row: StockMovementRow) => {
    setEditRow(row);
    setEditFrom(locationValue(row.fromProduction, row.fromWarehouseId));
    setEditTo(locationValue(row.toProduction, row.toWarehouseId));
    setEditQty(row.quantity);
    setEditNote(row.note || '');
  };

  const saveEdit = async () => {
    if (!editRow) return;
    if (!editTo) return toast.error('Select destination');
    if (editFrom === editTo) return toast.error('Choose two different locations');
    if (!Number.isInteger(Number(editQty)) || Number(editQty) < 1) return toast.error('Quantity must be a whole number greater than 0');
    setSaving(true);
    try {
      const res = await warehouseApi.updateMovement(editRow.id, {
        quantity: Number(editQty),
        fromWarehouse: locationId(editFrom),
        toWarehouse: locationId(editTo),
        note: editNote,
      });
      if (!res.success) throw new Error(res.message || 'Could not update assigned stock');
      toast.success('Assigned stock updated');
      setEditRow(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update assigned stock');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteRow) return;
    setSaving(true);
    try {
      const res = await warehouseApi.deleteMovement(deleteRow.id);
      if (!res.success) throw new Error(res.message || 'Could not delete assigned stock');
      toast.success('Assigned stock deleted');
      setDeleteRow(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete assigned stock');
    } finally {
      setSaving(false);
    }
  };

  const locationOptions = (
    <>
      <option value="production">Production</option>
      {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </>
  );

  return (
    <div>
      <PageHeader title="Assign Stock" subtitle="Production se warehouse me stock bhejo. Galat assign ho to table se edit ya delete karo. Total stock same rehta hai." />

      <section className="bg-white rounded-xl border border-border shadow-card p-5 mb-4">
        <h3 className="text-sm font-semibold text-maintext">Move stock</h3>
        <p className="text-xs text-subtext mt-1 mb-3">Warehouse me 200 bheja tha aur 150 rakhna hai, to 50 wapas Production bhejo. Naya stock add mat karo.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Product</label>
            <select className={inputClass} value={variantId} onChange={e => setVariantId(e.target.value)}>
              <option value="">Select product</option>
              {variants.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Quantity</label>
            <input className={inputClass} type="number" min={1} value={qty} onChange={e => setQty(Number(e.target.value))} />
          </div>
          <div>
            <label className={labelClass}>From</label>
            <select className={inputClass} value={fromLocation} onChange={e => setFromLocation(e.target.value)}>{locationOptions}</select>
          </div>
          <div>
            <label className={labelClass}>To</label>
            <select className={inputClass} value={toLocation} onChange={e => setToLocation(e.target.value)}>
              <option value="">Select</option>
              {locationOptions}
            </select>
          </div>
          <div>
            <label className={labelClass}>Note</label>
            <input className={inputClass} value={note} onChange={e => setNote(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <button onClick={assignStock} disabled={saving} className="mt-3 h-10 px-4 text-xs font-semibold bg-primary-600 text-white rounded-lg disabled:opacity-60">Assign stock</button>
      </section>

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search product or SKU" className="w-full sm:w-64" />
          <select value={warehouse} onChange={e => setWarehouse(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All locations</option>
            <option value="production">Production</option>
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
                <th className="text-left px-4 py-3">Date</th>
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-right px-4 py-3">Qty</th>
                <th className="text-left px-4 py-3">From</th>
                <th className="text-left px-4 py-3">To</th>
                <th className="text-left px-4 py-3">Note</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={9}>Loading assigned stock...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={9}>No assigned stock for this filter.</td></tr>
              ) : rows.map((row, index) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + index + 1}</td>
                  <td className="px-4 py-3">{new Date(row.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium text-maintext">{row.productName} · {row.variantName}</td>
                  <td className="px-4 py-3">{row.sku}</td>
                  <td className="px-4 py-3 text-right">{row.quantity}</td>
                  <td className="px-4 py-3">{row.from}</td>
                  <td className="px-4 py-3">{row.to}</td>
                  <td className="px-4 py-3 text-subtext">{row.note || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => openEdit(row)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600"><Pencil size={13} /></button>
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

      <Modal isOpen={!!editRow} onClose={() => setEditRow(null)} title="Edit assigned stock" size="md">
        <div className="space-y-3">
          <p className="text-xs text-subtext">{editRow?.productName} · {editRow?.sku}</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>From</label>
              <select className={inputClass} value={editFrom} onChange={e => setEditFrom(e.target.value)}>{locationOptions}</select>
            </div>
            <div>
              <label className={labelClass}>To</label>
              <select className={inputClass} value={editTo} onChange={e => setEditTo(e.target.value)}>
                <option value="">Select</option>
                {locationOptions}
              </select>
            </div>
          </div>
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

      <Modal isOpen={!!deleteRow} onClose={() => setDeleteRow(null)} title="Delete assigned stock" size="sm">
        <p className="text-sm text-maintext mb-4">Delete move of {deleteRow?.quantity} from {deleteRow?.from} to {deleteRow?.to}? Destination me available stock hona chahiye, warna delete nahi hoga.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteRow(null)} className="px-4 py-2 text-xs border border-border rounded-lg">Cancel</button>
          <button onClick={confirmDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg disabled:opacity-60">Delete</button>
        </div>
      </Modal>
    </div>
  );
}
