import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, SlidersHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAdmin } from '../../context/AdminContext';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/layout/PageHeader';
import { usePagination } from '../../hooks/usePagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCurrency } from '../../utils/formatters';
import type { Product, StockStatus } from '../../types';

const emptyProduct: Omit<Product, 'id'> = {
  name: '', category: '', currentStock: 0, threshold: 100, reorderQuantity: 0,
  status: 'In Stock', supplier: '', leadTime: '', price: 0, sku: '',
};

const categories = ['Fruits', 'Vegetables', 'Dairy', 'Meat', 'Grains', 'Bakery', 'Pantry', 'Seafood', 'Beverages'];
const statusOptions: StockStatus[] = ['In Stock', 'Low Stock', 'Needs Reordering', 'Out of Stock'];

export default function Inventory() {
  const { products, setProducts } = useAdmin();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<Omit<Product, 'id'>>(emptyProduct);
  const debouncedSearch = useDebounce(search, 250);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(debouncedSearch.toLowerCase()) || p.sku.toLowerCase().includes(debouncedSearch.toLowerCase());
      const matchCat = !categoryFilter || p.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [products, debouncedSearch, categoryFilter]);

  const { paginatedData, currentPage, totalPages, nextPage, prevPage, canGoNext, canGoPrev, startIndex, endIndex } = usePagination({ data: filtered, itemsPerPage: 10 });

  const openAdd = () => { setForm(emptyProduct); setAddModal(true); };
  const openEdit = (p: Product) => { setEditProduct(p); setForm({ name: p.name, category: p.category, currentStock: p.currentStock, threshold: p.threshold, reorderQuantity: p.reorderQuantity, status: p.status, supplier: p.supplier, leadTime: p.leadTime, price: p.price, sku: p.sku }); };

  const handleSaveAdd = () => {
    if (!form.name.trim()) { toast.error('Product name is required'); return; }
    const newProduct: Product = { ...form, id: `PRD-${Date.now()}` };
    setProducts([...products, newProduct]);
    setAddModal(false);
    toast.success('Product added successfully');
  };

  const handleSaveEdit = () => {
    if (!editProduct || !form.name.trim()) return;
    setProducts(products.map(p => p.id === editProduct.id ? { ...form, id: editProduct.id } : p));
    setEditProduct(null);
    toast.success('Product updated successfully');
  };

  const handleDelete = () => {
    if (!deleteProduct) return;
    setProducts(products.filter(p => p.id !== deleteProduct.id));
    setDeleteProduct(null);
    toast.success('Product deleted');
  };

  const FormFields = () => (
    <div className="grid grid-cols-2 gap-3">
      {[
        { label: 'Product Name', key: 'name', type: 'text' },
        { label: 'SKU', key: 'sku', type: 'text' },
        { label: 'Price', key: 'price', type: 'number' },
        { label: 'Current Stock', key: 'currentStock', type: 'number' },
        { label: 'Threshold', key: 'threshold', type: 'number' },
        { label: 'Reorder Quantity', key: 'reorderQuantity', type: 'number' },
        { label: 'Supplier', key: 'supplier', type: 'text' },
        { label: 'Lead Time', key: 'leadTime', type: 'text' },
      ].map(({ label, key, type }) => (
        <div key={key}>
          <label className="block text-xs font-medium text-maintext mb-1">{label}</label>
          <input
            type={type}
            value={form[key as keyof typeof form] as string | number}
            onChange={e => setForm(prev => ({ ...prev, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
            className="w-full px-3 py-2 text-xs border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
          />
        </div>
      ))}
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Category</label>
        <select value={form.category} onChange={e => setForm(prev => ({ ...prev, category: e.target.value }))} className="w-full px-3 py-2 text-xs border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
          <option value="">Select...</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-maintext mb-1">Status</label>
        <select value={form.status} onChange={e => setForm(prev => ({ ...prev, status: e.target.value as StockStatus }))} className="w-full px-3 py-2 text-xs border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
          {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Inventory Management"
        subtitle="Track and manage your product stock"
        actions={
          <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={13} /> Add Product
          </button>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search products..." className="w-56" />
            <div className="relative">
              <button onClick={() => setFilterOpen(!filterOpen)} className="flex items-center gap-1.5 px-3 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">
                <SlidersHorizontal size={12} /> Category {categoryFilter && <span className="w-1.5 h-1.5 bg-primary-600 rounded-full" />}
              </button>
              {filterOpen && (
                <div className="absolute left-0 top-full mt-1 w-36 bg-white rounded-lg shadow-dropdown border border-border z-10">
                  <button onClick={() => { setCategoryFilter(''); setFilterOpen(false); }} className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-50 ${!categoryFilter ? 'text-primary-600 font-medium' : 'text-maintext'}`}>All</button>
                  {categories.map(c => <button key={c} onClick={() => { setCategoryFilter(c); setFilterOpen(false); }} className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-50 ${categoryFilter === c ? 'text-primary-600 font-medium' : 'text-maintext'}`}>{c}</button>)}
                </div>
              )}
            </div>
          </div>
          <Pagination currentPage={currentPage} totalPages={totalPages} onNext={nextPage} onPrev={prevPage} canGoNext={canGoNext} canGoPrev={canGoPrev} startIndex={startIndex} endIndex={endIndex} total={filtered.length} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">Product</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">SKU</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Category</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Stock</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Threshold</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Price</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Supplier</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-10 text-subtext">No products found</td></tr>
              ) : paginatedData.map(product => (
                <tr key={product.id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-maintext">{product.name}</td>
                  <td className="px-3 py-3 font-mono text-subtext hidden sm:table-cell">{product.sku}</td>
                  <td className="px-3 py-3 text-maintext">{product.category}</td>
                  <td className="px-3 py-3 font-semibold text-maintext">{product.currentStock}</td>
                  <td className="px-3 py-3 text-maintext hidden md:table-cell">{product.threshold}</td>
                  <td className="px-3 py-3 text-maintext hidden lg:table-cell">{formatCurrency(product.price)}</td>
                  <td className="px-3 py-3"><StatusBadge status={product.status} /></td>
                  <td className="px-3 py-3 text-maintext hidden md:table-cell">{product.supplier}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => openEdit(product)} className="p-1 rounded hover:bg-primary-50 text-primary-600 transition-colors"><Pencil size={13} /></button>
                      <button onClick={() => setDeleteProduct(product)} className="p-1 rounded hover:bg-red-50 text-red-500 transition-colors"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Showing {filtered.length > 0 ? startIndex : 0}–{endIndex} of {filtered.length} products</span>
          <Pagination currentPage={currentPage} totalPages={totalPages} onNext={nextPage} onPrev={prevPage} canGoNext={canGoNext} canGoPrev={canGoPrev} />
        </div>
      </div>

      {/* Add Modal */}
      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add New Product" size="lg">
        <FormFields />
        <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
          <button onClick={() => setAddModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleSaveAdd} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium">Add Product</button>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={!!editProduct} onClose={() => setEditProduct(null)} title="Edit Product" size="lg">
        <FormFields />
        <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
          <button onClick={() => setEditProduct(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleSaveEdit} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium">Save Changes</button>
        </div>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal isOpen={!!deleteProduct} onClose={() => setDeleteProduct(null)} title="Delete Product" size="sm">
        <p className="text-sm text-maintext mb-4">Are you sure you want to delete <strong>{deleteProduct?.name}</strong>? This action cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteProduct(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleDelete} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium">Delete</button>
        </div>
      </Modal>
    </div>
  );
}
