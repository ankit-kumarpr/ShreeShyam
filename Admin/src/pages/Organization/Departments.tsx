import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { departmentApi } from '../../services/orgService';
import type { Department } from '../../services/orgService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatters';

export default function Departments() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(false);
  const [search, setSearch]   = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [addModal, setAddModal]       = useState(false);
  const [editItem, setEditItem]       = useState<Department | null>(null);
  const [deleteItem, setDeleteItem]   = useState<Department | null>(null);
  const [formName, setFormName]       = useState('');
  const [saving, setSaving]           = useState(false);

  const debouncedSearch = useDebounce(search, 350);
  const LIMIT = 10;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await departmentApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        page,
        limit: LIMIT,
      });
      if (res.success) {
        setDepartments(res.data);
        setTotal(res.pagination.total);
      }
    } catch {
      toast.error('Failed to load departments');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => { fetchDepartments(); }, [fetchDepartments]);
  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter]);

  // ── Create ──
  const handleCreate = async () => {
    if (!formName.trim()) { toast.error('Department name is required'); return; }
    setSaving(true);
    try {
      const res = await departmentApi.create(formName.trim());
      if (res.success) {
        toast.success('Department created');
        setAddModal(false);
        setFormName('');
        fetchDepartments();
      } else {
        toast.error((res as { message?: string }).message ?? 'Failed to create');
      }
    } catch {
      toast.error('Failed to create department');
    } finally {
      setSaving(false);
    }
  };

  // ── Update ──
  const handleUpdate = async () => {
    if (!editItem || !formName.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const res = await departmentApi.update(editItem._id, formName.trim());
      if (res.success) {
        toast.success('Department updated');
        setEditItem(null);
        setFormName('');
        fetchDepartments();
      } else {
        toast.error((res as { message?: string }).message ?? 'Failed to update');
      }
    } catch {
      toast.error('Failed to update department');
    } finally {
      setSaving(false);
    }
  };

  // ── Toggle Status ──
  const handleToggleStatus = async (dept: Department) => {
    const newStatus = dept.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await departmentApi.changeStatus(dept._id, newStatus);
      if (res.success) {
        toast.success(`Department marked ${newStatus}`);
        fetchDepartments();
      } else {
        toast.error((res as { message?: string }).message ?? 'Failed');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  // ── Delete ──
  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const res = await departmentApi.delete(deleteItem._id);
      if (res.success) {
        toast.success('Department deleted');
        setDeleteItem(null);
        fetchDepartments();
      } else {
        toast.error(res.message ?? 'Failed to delete');
      }
    } catch {
      toast.error('Failed to delete department');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (dept: Department) => { setEditItem(dept); setFormName(dept.name); };
  const openAdd  = () => { setFormName(''); setAddModal(true); };

  return (
    <div>
      <PageHeader
        title="Departments"
        subtitle="Organization → Departments"
        actions={
          <>
            <button onClick={fetchDepartments} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors" title="Refresh">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
              <Plus size={13} /> Add Department
            </button>
          </>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search departments..." className="w-56" />
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none focus:ring-2 focus:ring-primary-100"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} total</span>
            <Pagination
              currentPage={page} totalPages={totalPages}
              onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)}
              canGoNext={page < totalPages} canGoPrev={page > 1}
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Name</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Created</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-10 text-subtext">
                  <div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div>
                </td></tr>
              ) : departments.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-10 text-subtext">No departments found</td></tr>
              ) : departments.map((dept, idx) => (
                <tr key={dept._id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + idx + 1}</td>
                  <td className="px-3 py-3 font-medium text-maintext">{dept.name}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={dept.status === 'ACTIVE' ? 'In Stock' : 'Out of Stock'} />
                    <span className={`ml-1 text-[10px] font-medium ${dept.status === 'ACTIVE' ? 'text-green-600' : 'text-gray-500'}`}>{dept.status}</span>
                  </td>
                  <td className="px-3 py-3 text-subtext hidden sm:table-cell">{formatDate(dept.createdAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(dept)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600 transition-colors" title="Edit">
                        <Pencil size={13} />
                      </button>
                      <button onClick={() => handleToggleStatus(dept)} className="p-1.5 rounded hover:bg-gray-100 text-subtext transition-colors" title={dept.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}>
                        {dept.status === 'ACTIVE' ? <ToggleRight size={15} className="text-green-500" /> : <ToggleLeft size={15} />}
                      </button>
                      <button onClick={() => setDeleteItem(dept)} className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors" title="Delete">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Page {page} of {totalPages} · {total} departments</span>
          <Pagination
            currentPage={page} totalPages={totalPages}
            onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)}
            canGoNext={page < totalPages} canGoPrev={page > 1}
          />
        </div>
      </div>

      {/* Add Modal */}
      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add Department" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-maintext mb-1.5">Department Name *</label>
            <input
              autoFocus
              type="text"
              value={formName}
              onChange={e => setFormName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              placeholder="e.g. Sales, Operations"
              className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button onClick={() => setAddModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
            <button onClick={handleCreate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium disabled:opacity-60">
              {saving ? 'Creating...' : 'Create'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={!!editItem} onClose={() => setEditItem(null)} title="Edit Department" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-maintext mb-1.5">Department Name *</label>
            <input
              autoFocus
              type="text"
              value={formName}
              onChange={e => setFormName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleUpdate()}
              className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button onClick={() => setEditItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
            <button onClick={handleUpdate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Department" size="sm">
        <p className="text-sm text-maintext mb-4">
          Are you sure you want to delete <strong>{deleteItem?.name}</strong>?
          This will fail if any designations are linked to it.
        </p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium disabled:opacity-60">
            {saving ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
