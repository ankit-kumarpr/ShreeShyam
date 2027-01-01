import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, RefreshCw, Image, X, Check, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { bannerApi } from '../../services/bannerService';
import type { Banner, BannerType } from '../../services/bannerService';
import { categoryApi } from '../../services/categoryService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import { formatDate } from '../../utils/formatters';
import { prepareUploadImage } from '../../utils/compressImage';

const LIMIT = 10;

type BannerStatus = 'ACTIVE' | 'INACTIVE';
interface CategoryOption { _id: string; name: string }
interface BannerSize { width: number; height: number; ratio: string }

const BANNER_SIZES: Record<BannerType, BannerSize> = {
  WEBSITE: { width: 1600, height: 700, ratio: '16:7' },
  APPLICATION: { width: 1200, height: 600, ratio: '2:1' },
  PROMOTION: { width: 1200, height: 600, ratio: '2:1' },
  CATEGORY: { width: 1200, height: 480, ratio: '2.5:1' },
};

const INPUT = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100';

interface BannerListProps {
  type: BannerType;
  title: string;
  subtitle: string;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}

function SizeHint({ size }: { size: BannerSize }) {
  return (
    <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-primary-50 text-primary-700 text-xs">
      <Info size={14} className="mt-0.5 shrink-0" />
      <span>
        Recommended banner size: <strong>{size.width} × {size.height} px</strong> ({size.ratio} ratio) · Max 2 MB
      </span>
    </div>
  );
}

function ImagePicker({ value, existing, onChange, size }: { value: File | null; existing?: string | null; onChange: (f: File | null) => void; size?: BannerSize }) {
  const ref = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(existing ?? null);

  useEffect(() => {
    setRemoved(false);
  }, [existing]);

  useEffect(() => {
    if (value) {
      const url = URL.createObjectURL(value);
      setPreviewUrl(url);
      setRemoved(false);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(removed ? null : (existing ?? null));
  }, [value, existing, removed]);

  const handleFile = async (file: File | null) => {
    if (!file) {
      onChange(null);
      return;
    }
    try {
      const compressed = await prepareUploadImage(file, size?.width ?? 1600);
      onChange(compressed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid image');
      if (ref.current) ref.current.value = '';
    }
  };

  const clearImage = () => {
    setRemoved(true);
    onChange(null);
    if (ref.current) ref.current.value = '';
  };

  const frame = size ? { aspectRatio: `${size.width} / ${size.height}` } : undefined;
  const frameClass = size ? '' : 'h-36';

  return (
    <div className="space-y-2">
      {size && <SizeHint size={size} />}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => handleFile(e.target.files?.[0] ?? null)} />
      {previewUrl
        ? (
          <div className="relative">
            <img src={previewUrl} style={frame} className={`w-full ${frameClass} rounded-xl object-cover border border-border`} alt="preview" />
            <button type="button" onClick={clearImage} className="absolute top-2 right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center" aria-label="Remove image">
              <X size={12} />
            </button>
          </div>
        )
        : (
          <button type="button" style={frame} onClick={() => ref.current?.click()} className={`w-full ${frameClass} rounded-xl border-2 border-dashed border-gray-300 hover:border-primary-400 flex flex-col items-center justify-center gap-1 text-subtext hover:text-primary-600 transition-colors`}>
            <Image size={20} />
            <span className="text-xs">Upload banner image</span>
            {size && <span className="text-[11px]">{size.width} × {size.height} px</span>}
          </button>
        )}
      <div className="flex items-center justify-between text-xs text-subtext">
        <span>JPG, PNG, WebP · Max 2 MB · auto compressed</span>
        {previewUrl && (
          <button type="button" onClick={() => ref.current?.click()} className="text-primary-600 hover:underline">Change image</button>
        )}
      </div>
    </div>
  );
}

function CategoryPicker({ options, selected, onChange }: { options: CategoryOption[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const allSelected = options.length > 0 && options.every(c => selected.includes(c._id));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(s => s !== id) : [...selected, id]);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-xs font-medium text-maintext">Show in categories ({selected.length} selected)</label>
        {options.length > 0 && (
          <button type="button" onClick={() => onChange(allSelected ? [] : options.map(c => c._id))} className="text-xs text-primary-600 hover:underline">
            {allSelected ? 'Clear all' : 'Select all'}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2 p-2.5 border border-gray-300 rounded-lg max-h-40 overflow-y-auto">
        {options.length === 0 && <span className="text-xs text-subtext">No categories found</span>}
        {options.map(c => {
          const active = selected.includes(c._id);
          return (
            <button key={c._id} type="button" aria-pressed={active} onClick={() => toggle(c._id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors ${active ? 'bg-primary-600 border-primary-600 text-white' : 'bg-white border-gray-300 text-maintext hover:border-primary-400'}`}>
              {active && <Check size={11} />}
              {c.name}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-subtext">One banner can be shown on multiple categories.</p>
    </div>
  );
}

interface BannerFormProps {
  existing?: Banner | null;
  size?: BannerSize;
  image: File | null;
  onImage: (f: File | null) => void;
  order: number;
  onOrder: (n: number) => void;
  status: BannerStatus;
  onStatus: (s: BannerStatus) => void;
  categoryOptions?: CategoryOption[];
  categories: string[];
  onCategories: (ids: string[]) => void;
}

function BannerForm({ existing, size, image, onImage, order, onOrder, status, onStatus, categoryOptions, categories, onCategories }: BannerFormProps) {
  return (
    <div className="space-y-3">
      <ImagePicker value={image} existing={existing?.image} onChange={onImage} size={size} />
      {categoryOptions && <CategoryPicker options={categoryOptions} selected={categories} onChange={onCategories} />}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-maintext mb-1">Sort Order</label>
          <input type="number" value={order} onChange={e => onOrder(Number(e.target.value))} className={INPUT} />
        </div>
        {!existing && (
          <div>
            <label className="block text-xs font-medium text-maintext mb-1">Status</label>
            <select value={status} onChange={e => onStatus(e.target.value as BannerStatus)} className={INPUT}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BannerList({ type, title, subtitle }: BannerListProps) {
  const isCategory = type === 'CATEGORY';
  const size = BANNER_SIZES[type];
  const columns = isCategory ? 7 : 6;

  const [items, setItems]           = useState<Banner[]>([]);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [loading, setLoading]       = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [addModal, setAddModal]     = useState(false);
  const [editItem, setEditItem]     = useState<Banner | null>(null);
  const [deleteItem, setDeleteItem] = useState<Banner | null>(null);
  const [saving, setSaving]         = useState(false);
  const [formOrder, setFormOrder]   = useState(0);
  const [formStatus, setFormStatus] = useState<BannerStatus>('ACTIVE');
  const [formImage, setFormImage]   = useState<File | null>(null);
  const [formCategories, setFormCategories] = useState<string[]>([]);
  const [imageCleared, setImageCleared] = useState(false);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await bannerApi.list({ type, status: statusFilter || undefined, category: categoryFilter || undefined, page, limit: LIMIT });
      if (r.success) { setItems(r.data); setTotal(r.pagination.total); }
      else toast.error(r.message ?? 'Failed to load banners');
    } catch { toast.error('Failed to load banners'); }
    finally { setLoading(false); }
  }, [type, statusFilter, categoryFilter, page]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { setPage(1); }, [statusFilter, categoryFilter, type]);

  useEffect(() => {
    if (!isCategory) return;
    categoryApi.list({ limit: 100 })
      .then(r => { if (r.success) setCategoryOptions(r.data.map(c => ({ _id: c._id, name: c.name }))); })
      .catch(() => toast.error('Failed to load categories'));
  }, [isCategory]);

  const resetForm = () => { setFormOrder(0); setFormStatus('ACTIVE'); setFormImage(null); setFormCategories([]); setImageCleared(false); };
  const openAdd = () => { resetForm(); setAddModal(true); };
  const openEdit = (b: Banner) => {
    setEditItem(b); setFormOrder(b.sortOrder); setFormStatus(b.status); setFormImage(null); setImageCleared(false);
    setFormCategories((b.categories ?? []).map(c => c._id));
  };

  const handleImageChange = (file: File | null) => {
    setFormImage(file);
    setImageCleared(!file);
  };

  const categoriesPayload = isCategory ? formCategories : undefined;

  const handleCreate = async () => {
    if (!formImage) { toast.error('Banner image is required'); return; }
    if (isCategory && !formCategories.length) { toast.error('Select at least one category'); return; }
    setSaving(true);
    try {
      const r = await bannerApi.create({ type, status: formStatus, sortOrder: formOrder, categories: categoriesPayload, image: formImage });
      if (r.success) { toast.success('Banner created'); setAddModal(false); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleUpdate = async () => {
    if (!editItem) return;
    if (imageCleared && !formImage) { toast.error('Banner image is required'); return; }
    if (isCategory && !formCategories.length) { toast.error('Select at least one category'); return; }
    setSaving(true);
    try {
      const r = await bannerApi.update(editItem._id, { sortOrder: formOrder, categories: categoriesPayload, image: formImage });
      if (r.success) { toast.success('Banner updated'); setEditItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleToggle = async (b: Banner) => {
    const r = await bannerApi.changeStatus(b._id, b.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE').catch(() => null);
    if (r?.success) { toast.success('Status updated'); loadData(); } else toast.error('Failed');
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const r = await bannerApi.delete(deleteItem._id);
      if (r.success) { toast.success('Deleted'); setDeleteItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const formProps = {
    size,
    image: formImage,
    onImage: handleImageChange,
    order: formOrder,
    onOrder: setFormOrder,
    status: formStatus,
    onStatus: setFormStatus,
    categoryOptions: isCategory ? categoryOptions : undefined,
    categories: formCategories,
    onCategories: setFormCategories,
  };

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle}
        actions={
          <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={13} /> Add Banner
          </button>
        }
      />

      {size && <div className="mb-3"><SizeHint size={size} /></div>}

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
            {isCategory && (
              <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
                <option value="">All Categories</option>
                {categoryOptions.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            )}
            <button onClick={loadData} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors" aria-label="Refresh">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} banners</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Image</th>
                {isCategory && <th className="text-left px-3 py-3 font-medium text-subtext">Categories</th>}
                <th className="text-left px-3 py-3 font-medium text-subtext">Sort Order</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Created</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <tr><td colSpan={columns} className="py-10 text-center"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
                : items.length === 0
                  ? <tr><td colSpan={columns} className="py-10 text-center text-subtext">No banners found</td></tr>
                  : items.map((b, i) => (
                    <tr key={b._id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + i + 1}</td>
                      <td className="px-3 py-3">
                        <img src={b.image} alt="Banner" className={`${isCategory ? 'w-36 h-14' : 'w-28 h-14'} rounded-lg object-cover border border-border`} />
                      </td>
                      {isCategory && (
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {b.categories?.length
                              ? b.categories.map(c => <span key={c._id} className="px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 text-[10px] font-medium">{c.name}</span>)
                              : <span className="text-subtext">No category</span>}
                          </div>
                        </td>
                      )}
                      <td className="px-3 py-3 text-subtext">{b.sortOrder}</td>
                      <td className="px-3 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-3 py-3 text-subtext hidden lg:table-cell">{formatDate(b.createdAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openEdit(b)} aria-label="Edit banner" className="p-1.5 rounded hover:bg-primary-50 text-primary-600 transition-colors"><Pencil size={13} /></button>
                          <button onClick={() => handleToggle(b)} aria-label="Toggle status" className="p-1.5 rounded hover:bg-gray-100 text-subtext transition-colors">
                            {b.status === 'ACTIVE' ? <ToggleRight size={15} className="text-green-500" /> : <ToggleLeft size={15} />}
                          </button>
                          <button onClick={() => setDeleteItem(b)} aria-label="Delete banner" className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors"><Trash2 size={13} /></button>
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

      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add Banner" size="md">
        <BannerForm {...formProps} />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setAddModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleCreate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">{saving ? 'Creating...' : 'Create'}</button>
        </div>
      </Modal>

      <Modal isOpen={!!editItem} onClose={() => setEditItem(null)} title="Edit Banner" size="md">
        <BannerForm {...formProps} existing={editItem} />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setEditItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleUpdate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">{saving ? 'Saving...' : 'Save'}</button>
        </div>
      </Modal>

      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Banner" size="sm">
        <p className="text-sm text-maintext mb-4">Delete this banner? This action cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium disabled:opacity-60">{saving ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  );
}
