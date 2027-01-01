import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, RefreshCw, Image, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { subCategoryApi, categoryApi } from '../../services/categoryService';
import type { SubCategory, Category } from '../../services/categoryService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatters';
import { prepareUploadImage } from '../../utils/compressImage';

const LIMIT = 10;

function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{status}</span>;
}

function Thumb({ url, name }: { url: string | null; name: string }) {
  if (!url) return <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0"><Image size={14} className="text-subtext" /></div>;
  return <img src={url} alt={name} className="w-9 h-9 rounded-lg object-cover flex-shrink-0 border border-border" />;
}

function ImagePicker({ value, existing, onChange }: { value: File | null; existing?: string | null; onChange: (f: File | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState(false);
  const preview = value ? URL.createObjectURL(value) : (!removed ? existing ?? null : null);

  const handleFile = async (file: File | null) => {
    if (!file) { onChange(null); return; }
    try {
      onChange(await prepareUploadImage(file, 800));
      setRemoved(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid image');
      if (ref.current) ref.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => handleFile(e.target.files?.[0] ?? null)} />
      {preview
        ? <div className="relative w-16 h-16 flex-shrink-0">
            <img src={preview} className="w-16 h-16 rounded-xl object-cover border border-border" alt="preview" />
            <button type="button" onClick={() => { setRemoved(true); onChange(null); }} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"><X size={10} /></button>
          </div>
        : <button type="button" onClick={() => ref.current?.click()} className="w-16 h-16 rounded-xl border-2 border-dashed border-border hover:border-primary-400 flex flex-col items-center justify-center gap-1 text-subtext hover:text-primary-600 transition-colors">
            <Image size={16} /><span className="text-[9px]">Upload</span>
          </button>
      }
      <div className="text-xs text-subtext">
        <p>JPG, PNG, WebP · Max 2 MB</p>
        <button type="button" onClick={() => ref.current?.click()} className="text-primary-600 hover:underline mt-0.5">{preview ? 'Change image' : 'Choose image'}</button>
      </div>
    </div>
  );
}

export default function SubCategoryList() {
  const [items, setItems]           = useState<SubCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [loading, setLoading]       = useState(false);
  const [search, setSearch]         = useState('');
  const [catFilter, setCatFilter]   = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [addModal, setAddModal]     = useState(false);
  const [editItem, setEditItem]     = useState<SubCategory | null>(null);
  const [deleteItem, setDeleteItem] = useState<SubCategory | null>(null);
  const [saving, setSaving]         = useState(false);
  const [formName, setFormName]     = useState('');
  const [formCat, setFormCat]       = useState('');
  const [formDesc, setFormDesc]     = useState('');
  const [formOrder, setFormOrder]   = useState(0);
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formImage, setFormImage]   = useState<File | null>(null);

  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  useEffect(() => {
    categoryApi.list({ status: 'ACTIVE', limit: 100 })
      .then(r => { if (r.success) setCategories(r.data); }).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await subCategoryApi.list({ search: debouncedSearch || undefined, status: statusFilter || undefined, category: catFilter || undefined, page, limit: LIMIT });
      if (r.success) { setItems(r.data); setTotal(r.pagination.total); }
    } catch { toast.error('Failed to load sub-categories'); }
    finally { setLoading(false); }
  }, [debouncedSearch, statusFilter, catFilter, page]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, catFilter]);

  const resetForm = () => { setFormName(''); setFormCat(''); setFormDesc(''); setFormOrder(0); setFormStatus('ACTIVE'); setFormImage(null); };
  const openAdd  = () => { resetForm(); setAddModal(true); };
  const openEdit = (s: SubCategory) => {
    setEditItem(s); setFormName(s.name); setFormDesc(s.description);
    setFormOrder(s.sortOrder); setFormStatus(s.status); setFormImage(null);
    setFormCat(typeof s.category === 'object' ? s.category._id : s.category);
  };

  const getCatName = (s: SubCategory) =>
    typeof s.category === 'object' ? s.category.name : (categories.find(c => c._id === s.category)?.name ?? '—');

  const handleCreate = async () => {
    if (!formName.trim()) { toast.error('Name is required'); return; }
    if (!formCat) { toast.error('Select a parent category'); return; }
    setSaving(true);
    try {
      const r = await subCategoryApi.create({ name: formName, category: formCat, description: formDesc, status: formStatus, sortOrder: formOrder, image: formImage });
      if (r.success) { toast.success('Sub-category created'); setAddModal(false); loadData(); }
      else toast.error((r as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleUpdate = async () => {
    if (!editItem || !formName.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const r = await subCategoryApi.update(editItem._id, { name: formName, category: formCat || undefined, description: formDesc, sortOrder: formOrder, image: formImage });
      if (r.success) { toast.success('Updated'); setEditItem(null); loadData(); }
      else toast.error((r as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleToggle = async (s: SubCategory) => {
    const r = await subCategoryApi.changeStatus(s._id, s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE').catch(() => null);
    if (r?.success) { toast.success('Status updated'); loadData(); } else toast.error('Failed');
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const r = await subCategoryApi.delete(deleteItem._id);
      if (r.success) { toast.success('Deleted'); setDeleteItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const FormFields = ({ existing }: { existing?: SubCategory | null }) => (
    <div className="space-y-3">
      <ImagePicker value={formImage} existing={existing?.image} onChange={setFormImage} />
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Name *</label>
        <input autoFocus type="text" value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g. Apples"
          className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500" />
      </div>
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Parent Category *</label>
        <select value={formCat} onChange={e => setFormCat(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
          <option value="">Select category...</option>
          {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Description</label>
        <textarea value={formDesc} onChange={e => setFormDesc(e.target.value)} rows={2}
          className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 resize-none" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-maintext mb-1">Sort Order</label>
          <input type="number" value={formOrder} onChange={e => setFormOrder(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100" />
        </div>
        <div>
          <label className="block text-xs font-medium text-maintext mb-1">Status</label>
          <select value={formStatus} onChange={e => setFormStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
            className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
            <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader title="Sub-Categories" subtitle="Manage product sub-categories"
        actions={
          <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={13} /> Add Sub-Category
          </button>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search sub-categories..." className="w-48" />
            <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Categories</option>
              {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
            <button onClick={loadData} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors"><RefreshCw size={13} className={loading ? 'animate-spin' : ''} /></button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} sub-categories</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Sub-Category</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Parent Category</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Slug</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Order</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Created</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <tr><td colSpan={8} className="py-10 text-center"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
                : items.length === 0
                  ? <tr><td colSpan={8} className="py-10 text-center text-subtext">No sub-categories found</td></tr>
                  : items.map((s, i) => (
                    <tr key={s._id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + i + 1}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <Thumb url={s.image} name={s.name} />
                          <div>
                            <p className="font-medium text-maintext">{s.name}</p>
                            {s.description && <p className="text-subtext text-[10px] truncate max-w-[120px]">{s.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex px-2 py-0.5 bg-primary-50 text-primary-600 rounded text-[10px] font-medium">{getCatName(s)}</span>
                      </td>
                      <td className="px-3 py-3 text-subtext font-mono text-[10px] hidden sm:table-cell">{s.slug}</td>
                      <td className="px-3 py-3 text-subtext hidden md:table-cell">{s.sortOrder}</td>
                      <td className="px-3 py-3"><StatusBadge status={s.status} /></td>
                      <td className="px-3 py-3 text-subtext hidden lg:table-cell">{formatDate(s.createdAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600 transition-colors"><Pencil size={13} /></button>
                          <button onClick={() => handleToggle(s)} className="p-1.5 rounded hover:bg-gray-100 text-subtext transition-colors">
                            {s.status === 'ACTIVE' ? <ToggleRight size={15} className="text-green-500" /> : <ToggleLeft size={15} />}
                          </button>
                          <button onClick={() => setDeleteItem(s)} className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors"><Trash2 size={13} /></button>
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

      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add Sub-Category" size="md">
        <FormFields />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setAddModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleCreate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">{saving ? 'Creating...' : 'Create'}</button>
        </div>
      </Modal>

      <Modal isOpen={!!editItem} onClose={() => setEditItem(null)} title={`Edit — ${editItem?.name ?? ''}`} size="md">
        <FormFields existing={editItem} />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setEditItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleUpdate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">{saving ? 'Saving...' : 'Save'}</button>
        </div>
      </Modal>

      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Sub-Category" size="sm">
        <p className="text-sm text-maintext mb-4">Delete <strong>{deleteItem?.name}</strong>?</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium disabled:opacity-60">{saving ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  );
}
