import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, RefreshCw, Image, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { categoryApi } from '../../services/categoryService';
import type { Category } from '../../services/categoryService';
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

export default function CategoryList() {
  const [items, setItems]           = useState<Category[]>([]);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [loading, setLoading]       = useState(false);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [addModal, setAddModal]     = useState(false);
  const [editItem, setEditItem]     = useState<Category | null>(null);
  const [deleteItem, setDeleteItem] = useState<Category | null>(null);
  const [saving, setSaving]         = useState(false);
  const [formName, setFormName]     = useState('');
  const [formDesc, setFormDesc]     = useState('');
  const [formOrder, setFormOrder]   = useState(0);
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formImage, setFormImage]   = useState<File | null>(null);

  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await categoryApi.list({ search: debouncedSearch || undefined, status: statusFilter || undefined, page, limit: LIMIT });
      if (r.success) { setItems(r.data); setTotal(r.pagination.total); }
    } catch { toast.error('Failed to load categories'); }
    finally { setLoading(false); }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter]);

  const resetForm = () => { setFormName(''); setFormDesc(''); setFormOrder(0); setFormStatus('ACTIVE'); setFormImage(null); };

  const openAdd = () => { resetForm(); setAddModal(true); };
  const openEdit = (c: Category) => { setEditItem(c); setFormName(c.name); setFormDesc(c.description); setFormOrder(c.sortOrder); setFormStatus(c.status); setFormImage(null); };

  const handleCreate = async () => {
    if (!formName.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const r = await categoryApi.create({ name: formName, description: formDesc, status: formStatus, sortOrder: formOrder, image: formImage });
      if (r.success) { toast.success('Category created'); setAddModal(false); loadData(); }
      else toast.error((r as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleUpdate = async () => {
    if (!editItem || !formName.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const r = await categoryApi.update(editItem._id, { name: formName, description: formDesc, sortOrder: formOrder, image: formImage });
      if (r.success) { toast.success('Category updated'); setEditItem(null); loadData(); }
      else toast.error((r as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleToggle = async (c: Category) => {
    const r = await categoryApi.changeStatus(c._id, c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE').catch(() => null);
    if (r?.success) { toast.success('Status updated'); loadData(); } else toast.error('Failed');
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const r = await categoryApi.delete(deleteItem._id);
      if (r.success) { toast.success('Deleted'); setDeleteItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed — sub-categories may be linked');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const FormFields = ({ existing }: { existing?: Category | null }) => (
    <div className="space-y-3">
      <ImagePicker value={formImage} existing={existing?.image} onChange={setFormImage} />
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Name *</label>
        <input autoFocus type="text" value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g. Fruits & Vegetables"
          className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500" />
      </div>
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Description</label>
        <textarea value={formDesc} onChange={e => setFormDesc(e.target.value)} rows={2} placeholder="Optional description"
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
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader title="Categories" subtitle="Manage product categories"
        actions={
          <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={13} /> Add Category
          </button>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search categories..." className="w-52" />
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
            <button onClick={loadData} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors"><RefreshCw size={13} className={loading ? 'animate-spin' : ''} /></button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} categories</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Category</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Slug</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Order</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Created</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <tr><td colSpan={7} className="py-10 text-center"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
                : items.length === 0
                  ? <tr><td colSpan={7} className="py-10 text-center text-subtext">No categories found</td></tr>
                  : items.map((c, i) => (
                    <tr key={c._id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + i + 1}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <Thumb url={c.image} name={c.name} />
                          <div>
                            <p className="font-medium text-maintext">{c.name}</p>
                            {c.description && <p className="text-subtext text-[10px] truncate max-w-[160px]">{c.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-subtext font-mono text-[10px] hidden sm:table-cell">{c.slug}</td>
                      <td className="px-3 py-3 text-subtext hidden md:table-cell">{c.sortOrder}</td>
                      <td className="px-3 py-3"><StatusBadge status={c.status} /></td>
                      <td className="px-3 py-3 text-subtext hidden lg:table-cell">{formatDate(c.createdAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openEdit(c)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600 transition-colors"><Pencil size={13} /></button>
                          <button onClick={() => handleToggle(c)} className="p-1.5 rounded hover:bg-gray-100 text-subtext transition-colors">
                            {c.status === 'ACTIVE' ? <ToggleRight size={15} className="text-green-500" /> : <ToggleLeft size={15} />}
                          </button>
                          <button onClick={() => setDeleteItem(c)} className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors"><Trash2 size={13} /></button>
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

      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add Category" size="md">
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

      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Category" size="sm">
        <p className="text-sm text-maintext mb-4">Delete <strong>{deleteItem?.name}</strong>? This will fail if sub-categories are linked.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium disabled:opacity-60">{saving ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  );
}
