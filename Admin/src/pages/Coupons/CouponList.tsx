import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Pencil, Plus, RefreshCw, Ticket, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { couponApi } from '../../services/couponService';
import type { Coupon, CouponDiscountType, CouponPayload, CouponStatus } from '../../services/couponService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatters';

const LIMIT = 10;
const inputClass = 'w-full h-10 px-3 text-sm border border-gray-400 bg-white text-maintext rounded-lg placeholder:text-gray-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-100';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

type CouponFormState = {
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscountAmount: string;
  minOrderAmount: number;
  startDate: string;
  endDate: string;
  usageLimit: number;
  perUserLimit: number;
  status: CouponStatus;
};

const emptyForm: CouponFormState = {
  code: '',
  title: '',
  description: '',
  discountType: 'PERCENT',
  discountValue: 10,
  maxDiscountAmount: '',
  minOrderAmount: 0,
  startDate: '',
  endDate: '',
  usageLimit: 0,
  perUserLimit: 1,
  status: 'ACTIVE',
};

const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : '');

const discountLabel = (coupon: Coupon) =>
  coupon.discountType === 'PERCENT'
    ? `${coupon.discountValue}% off${coupon.maxDiscountAmount ? ` up to ₹${coupon.maxDiscountAmount}` : ''}`
    : `₹${coupon.discountValue} off`;

function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{status}</span>;
}

function CouponFormFields({ form, setForm }: { form: CouponFormState; setForm: Dispatch<SetStateAction<CouponFormState>> }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={labelClass}>Coupon Code *</label>
        <input value={form.code} onChange={e => setForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))} placeholder="e.g. SAVE10" className={`${inputClass} font-mono`} />
      </div>
      <div>
        <label className={labelClass}>Title *</label>
        <input value={form.title} onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))} placeholder="e.g. 10% off" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Discount Type *</label>
        <select value={form.discountType} onChange={e => setForm(prev => ({ ...prev, discountType: e.target.value as CouponDiscountType }))} className={inputClass}>
          <option value="PERCENT">Percent Off (%)</option>
          <option value="FIXED">Fixed Amount (₹)</option>
        </select>
      </div>
      <div>
        <label className={labelClass}>{form.discountType === 'PERCENT' ? 'Percent Off *' : 'Fixed Amount (₹) *'}</label>
        <input type="number" value={form.discountValue} onChange={e => setForm(prev => ({ ...prev, discountValue: Number(e.target.value) }))} className={inputClass} />
      </div>
      {form.discountType === 'PERCENT' && (
        <div>
          <label className={labelClass}>Max Discount (₹)</label>
          <input type="number" value={form.maxDiscountAmount} onChange={e => setForm(prev => ({ ...prev, maxDiscountAmount: e.target.value }))} placeholder="Optional cap" className={inputClass} />
        </div>
      )}
      <div>
        <label className={labelClass}>Minimum Order (₹)</label>
        <input type="number" value={form.minOrderAmount} onChange={e => setForm(prev => ({ ...prev, minOrderAmount: Number(e.target.value) }))} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Usage Limit</label>
        <input type="number" value={form.usageLimit} onChange={e => setForm(prev => ({ ...prev, usageLimit: Number(e.target.value) }))} placeholder="0 = unlimited" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Per User Limit</label>
        <input type="number" value={form.perUserLimit} onChange={e => setForm(prev => ({ ...prev, perUserLimit: Number(e.target.value) }))} placeholder="0 = unlimited" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Start Date</label>
        <input type="date" value={form.startDate} onChange={e => setForm(prev => ({ ...prev, startDate: e.target.value }))} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>End Date</label>
        <input type="date" value={form.endDate} onChange={e => setForm(prev => ({ ...prev, endDate: e.target.value }))} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Status</label>
        <select value={form.status} onChange={e => setForm(prev => ({ ...prev, status: e.target.value as CouponStatus }))} className={inputClass}>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass}>Description</label>
        <textarea value={form.description} onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))} rows={2} placeholder="Optional details for this coupon" className="w-full px-3 py-2 text-sm border border-gray-400 bg-white text-maintext rounded-lg resize-none focus:outline-none focus:border-primary-500" />
      </div>
    </div>
  );
}

export default function CouponList() {
  const [items, setItems] = useState<Coupon[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [addModal, setAddModal] = useState(false);
  const [editItem, setEditItem] = useState<Coupon | null>(null);
  const [deleteItem, setDeleteItem] = useState<Coupon | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await couponApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        discountType: typeFilter || undefined,
        page,
        limit: LIMIT,
      });
      if (r.success) { setItems(r.data); setTotal(r.pagination.total); }
      else toast.error(r.message ?? 'Failed to load coupons');
    } catch { toast.error('Failed to load coupons'); }
    finally { setLoading(false); }
  }, [debouncedSearch, statusFilter, typeFilter, page]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, typeFilter]);

  const openAdd = () => {
    setForm({ ...emptyForm, startDate: new Date().toISOString().slice(0, 10) });
    setAddModal(true);
  };

  const openEdit = (coupon: Coupon) => {
    setEditItem(coupon);
    setForm({
      code: coupon.code,
      title: coupon.title,
      description: coupon.description ?? '',
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      maxDiscountAmount: coupon.maxDiscountAmount != null ? String(coupon.maxDiscountAmount) : '',
      minOrderAmount: coupon.minOrderAmount,
      startDate: toDateInput(coupon.startDate),
      endDate: toDateInput(coupon.endDate),
      usageLimit: coupon.usageLimit,
      perUserLimit: coupon.perUserLimit,
      status: coupon.status,
    });
  };

  const payload = (): CouponPayload => ({
    code: form.code.trim().toUpperCase(),
    title: form.title.trim(),
    description: form.description.trim(),
    discountType: form.discountType,
    discountValue: Number(form.discountValue),
    maxDiscountAmount: form.discountType === 'PERCENT' && form.maxDiscountAmount !== '' ? Number(form.maxDiscountAmount) : null,
    minOrderAmount: Number(form.minOrderAmount) || 0,
    startDate: form.startDate || undefined,
    endDate: form.endDate || null,
    usageLimit: Number(form.usageLimit) || 0,
    perUserLimit: Number(form.perUserLimit) || 0,
    status: form.status,
  });

  const validate = () => {
    if (!form.code.trim()) return 'Coupon code is required';
    if (!form.title.trim()) return 'Title is required';
    if (form.discountType === 'PERCENT' && (form.discountValue < 1 || form.discountValue > 100)) return 'Percent off must be between 1 and 100';
    if (form.discountType === 'FIXED' && form.discountValue <= 0) return 'Fixed amount must be greater than 0';
    if (form.startDate && form.endDate && form.endDate < form.startDate) return 'End date cannot be before start date';
    return null;
  };

  const handleCreate = async () => {
    const error = validate();
    if (error) { toast.error(error); return; }
    setSaving(true);
    try {
      const r = await couponApi.create(payload());
      if (r.success) { toast.success('Coupon created'); setAddModal(false); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleUpdate = async () => {
    if (!editItem) return;
    const error = validate();
    if (error) { toast.error(error); return; }
    setSaving(true);
    try {
      const r = await couponApi.update(editItem._id, payload());
      if (r.success) { toast.success('Coupon updated'); setEditItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleToggle = async (coupon: Coupon) => {
    const r = await couponApi.changeStatus(coupon._id, coupon.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE').catch(() => null);
    if (r?.success) { toast.success('Status updated'); loadData(); } else toast.error('Failed');
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const r = await couponApi.delete(deleteItem._id);
      if (r.success) { toast.success('Coupon deleted'); setDeleteItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="Coupons" subtitle="Create percent off and fixed amount coupon codes"
        actions={
          <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={13} /> Add Coupon
          </button>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search code or title..." className="w-56" />
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Types</option>
              <option value="PERCENT">Percent Off</option>
              <option value="FIXED">Fixed Amount</option>
            </select>
            <button onClick={loadData} className="p-2 rounded-lg border border-gray-400 hover:bg-gray-50 text-subtext">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} coupons</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Coupon</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Discount</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Min Order</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Validity</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Used</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <tr><td colSpan={8} className="py-10 text-center"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
                : items.length === 0
                  ? <tr><td colSpan={8} className="py-10 text-center text-subtext">No coupons found</td></tr>
                  : items.map((coupon, i) => (
                    <tr key={coupon._id} className="border-b border-border last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + i + 1}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center"><Ticket size={14} className="text-primary-600" /></div>
                          <div>
                            <p className="font-semibold font-mono text-maintext">{coupon.code}</p>
                            <p className="text-subtext text-[10px]">{coupon.title}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${coupon.discountType === 'PERCENT' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {discountLabel(coupon)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-subtext hidden md:table-cell">₹{coupon.minOrderAmount}</td>
                      <td className="px-3 py-3 text-subtext hidden lg:table-cell">
                        {formatDate(coupon.startDate)}{coupon.endDate ? ` – ${formatDate(coupon.endDate)}` : ' onwards'}
                      </td>
                      <td className="px-3 py-3 text-subtext hidden sm:table-cell">{coupon.usedCount}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}</td>
                      <td className="px-3 py-3"><StatusBadge status={coupon.status} /></td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openEdit(coupon)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600" title="Edit"><Pencil size={13} /></button>
                          <button onClick={() => handleToggle(coupon)} className="p-1.5 rounded hover:bg-gray-100 text-subtext" title="Toggle status">
                            {coupon.status === 'ACTIVE' ? <ToggleRight size={15} className="text-green-500" /> : <ToggleLeft size={15} />}
                          </button>
                          <button onClick={() => setDeleteItem(coupon)} className="p-1.5 rounded hover:bg-red-50 text-red-500" title="Delete"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Page {page} of {totalPages} · {total} total</span>
          <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
        </div>
      </div>

      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add Coupon" size="lg">
        <CouponFormFields form={form} setForm={setForm} />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setAddModal(false)} className="px-4 py-2 text-xs border border-gray-400 rounded-lg hover:bg-gray-50">Cancel</button>
          <button onClick={handleCreate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg font-medium disabled:opacity-60">{saving ? 'Creating...' : 'Create Coupon'}</button>
        </div>
      </Modal>

      <Modal isOpen={!!editItem} onClose={() => setEditItem(null)} title={`Edit — ${editItem?.code ?? ''}`} size="lg">
        <CouponFormFields form={form} setForm={setForm} />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setEditItem(null)} className="px-4 py-2 text-xs border border-gray-400 rounded-lg hover:bg-gray-50">Cancel</button>
          <button onClick={handleUpdate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg font-medium disabled:opacity-60">{saving ? 'Saving...' : 'Save Coupon'}</button>
        </div>
      </Modal>

      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Coupon" size="sm">
        <p className="text-sm text-maintext mb-4">Delete coupon <strong>{deleteItem?.code}</strong>?</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg font-medium disabled:opacity-60">{saving ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  );
}
