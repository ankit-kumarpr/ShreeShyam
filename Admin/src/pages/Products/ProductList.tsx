import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Image, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { productApi } from '../../services/productService';
import type { NamedRef, Product, ProductStatus } from '../../services/productService';
import { categoryApi } from '../../services/categoryService';
import type { Category } from '../../services/categoryService';
import { brandApi } from '../../services/brandService';
import type { Brand } from '../../services/brandService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatters';

const LIMIT = 10;

const rupee = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function nameOf(value: NamedRef | string | null | undefined) {
  if (!value) return '—';
  return typeof value === 'object' ? value.name : value;
}

function StatusBadge({ status }: { status: string }) {
  const cls = status === 'ACTIVE' ? 'bg-green-100 text-green-700'
    : status === 'DRAFT' ? 'bg-yellow-100 text-yellow-700'
    : 'bg-gray-100 text-gray-600';
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>{status}</span>;
}

export default function ProductList() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState('');
  const [deleteItem, setDeleteItem] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  useEffect(() => {
    categoryApi.list({ limit: 100 }).then(r => { if (r.success) setCategories(r.data); }).catch(() => {});
    brandApi.list({ limit: 100 }).then(r => { if (r.success) setBrands(r.data); }).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await productApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        brand: brandFilter || undefined,
        productType: typeFilter || undefined,
        visibility: visibilityFilter || undefined,
        page,
        limit: LIMIT,
      });
      if (r.success) { setItems(r.data); setTotal(r.pagination.total); }
      else toast.error(r.message ?? 'Failed to load products');
    } catch { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  }, [debouncedSearch, statusFilter, categoryFilter, brandFilter, typeFilter, visibilityFilter, page]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, categoryFilter, brandFilter, typeFilter, visibilityFilter]);

  const handleStatus = async (p: Product, status: ProductStatus) => {
    const r = await productApi.changeStatus(p._id, status).catch(() => null);
    if (r?.success) { toast.success('Status updated'); loadData(); } else toast.error(r?.message ?? 'Failed');
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const r = await productApi.delete(deleteItem._id);
      if (r.success) { toast.success('Product deleted'); setDeleteItem(null); loadData(); }
      else toast.error(r.message ?? 'Failed');
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="Products" subtitle="Manage catalog products, variants, pricing and stock"
        actions={
          <button onClick={() => navigate('/dashboard/products/new')} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={13} /> Add Product
          </button>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search name, slug or SKU..." className="w-full sm:w-56" />
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="DRAFT">Draft</option>
            </select>
            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Categories</option>
              {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <select value={brandFilter} onChange={e => setBrandFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Brands</option>
              {brands.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Types</option>
              <option value="SIMPLE">Simple</option>
              <option value="VARIABLE">Variable</option>
            </select>
            <select value={visibilityFilter} onChange={e => setVisibilityFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white text-maintext rounded-lg">
              <option value="">All Visibility</option>
              <option value="website">Website</option>
              <option value="app">Mobile App</option>
              <option value="none">Hidden on both</option>
            </select>
            <button onClick={loadData} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-subtext">{total} products</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Product</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Category</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Type</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Price</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Stock</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Visibility</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden xl:table-cell">Created</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? <tr><td colSpan={10} className="py-10 text-center"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
                : items.length === 0
                  ? <tr><td colSpan={10} className="py-10 text-center text-subtext">No products found</td></tr>
                  : items.map((p, i) => (
                    <tr key={p._id} className="border-b border-border last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + i + 1}</td>
                      <td className="px-3 py-3">
                        <button type="button" onClick={() => navigate(`/dashboard/products/${p._id}`)} className="flex items-center gap-2.5 text-left">
                          {p.primaryImage
                            ? <img src={p.primaryImage} alt={p.name} className="w-9 h-9 rounded-lg object-cover border border-border" />
                            : <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center"><Image size={14} className="text-subtext" /></div>}
                          <div>
                            <p className="font-medium text-maintext hover:text-primary-600">{p.name}</p>
                            <p className="text-subtext text-[10px]">{p.variants?.[0]?.sku ? `${p.variants[0].sku} · ` : ''}{nameOf(p.brand)} · {p.variantCount} variant{p.variantCount === 1 ? '' : 's'}</p>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-subtext hidden md:table-cell">{nameOf(p.category)}</td>
                      <td className="px-3 py-3 hidden lg:table-cell">
                        <span className="inline-flex px-2 py-0.5 rounded bg-primary-50 text-primary-600 text-[10px] font-semibold">{p.productType}</span>
                      </td>
                      <td className="px-3 py-3 text-maintext">
                        {p.minPrice === p.maxPrice ? rupee(p.minPrice) : `${rupee(p.minPrice)} – ${rupee(p.maxPrice)}`}
                      </td>
                      <td className="px-3 py-3 text-subtext hidden sm:table-cell">{p.totalStock}</td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${p.visibility?.website ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>Web</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${p.visibility?.app ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-400'}`}>App</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <select value={p.status} onChange={e => handleStatus(p, e.target.value as ProductStatus)} className="px-2 py-1 text-[10px] border border-border rounded-lg bg-white">
                          <option value="DRAFT">DRAFT</option>
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                        <div className="mt-1"><StatusBadge status={p.status} /></div>
                      </td>
                      <td className="px-3 py-3 text-subtext hidden xl:table-cell">{formatDate(p.createdAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => navigate(`/dashboard/products/${p._id}`)} className="p-1.5 rounded hover:bg-gray-100 text-subtext" title="View"><Eye size={13} /></button>
                          <button onClick={() => navigate(`/dashboard/products/${p._id}/edit`)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600" title="Edit"><Pencil size={13} /></button>
                          <button onClick={() => setDeleteItem(p)} className="p-1.5 rounded hover:bg-red-50 text-red-500" title="Delete"><Trash2 size={13} /></button>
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

      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Product" size="sm">
        <p className="text-sm text-maintext mb-4">Delete <strong>{deleteItem?.name}</strong>? Variants and images will also be removed.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium disabled:opacity-60">{saving ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  );
}
