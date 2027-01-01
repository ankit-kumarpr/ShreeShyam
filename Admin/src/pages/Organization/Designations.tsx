import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, RefreshCw, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { designationApi, departmentApi } from '../../services/orgService';
import type { Designation, Department } from '../../services/orgService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatters';

// All permission groups (mirrors backend constants/permissions.js)
const PERMISSION_GROUPS = [
  {
    key: 'org', label: 'Organization',
    permissions: [
      { key: 'departments.view',         label: 'View departments' },
      { key: 'departments.create',       label: 'Create department' },
      { key: 'departments.edit',         label: 'Edit department' },
      { key: 'departments.status',       label: 'Change department status' },
      { key: 'departments.delete',       label: 'Delete department' },
      { key: 'designations.view',        label: 'View designations' },
      { key: 'designations.create',      label: 'Create designation' },
      { key: 'designations.edit',        label: 'Edit designation' },
      { key: 'designations.status',      label: 'Change designation status' },
      { key: 'designations.delete',      label: 'Delete designation' },
      { key: 'designations.permissions', label: 'Set designation permissions' },
      { key: 'staff.view',               label: 'View employees' },
      { key: 'staff.create',             label: 'Create employee' },
      { key: 'staff.edit',               label: 'Edit employee' },
      { key: 'staff.delete',             label: 'Delete employee' },
      { key: 'staff.permissions',        label: 'Assign employee permissions' },
      { key: 'staff.status',             label: 'Change employee status' },
    ],
  },
  {
    key: 'orders', label: 'Orders',
    permissions: [
      { key: 'orders.view',            label: 'View orders' },
      { key: 'orders.update_status',   label: 'Update order status' },
      { key: 'orders.collect_payment', label: 'Record COD payment' },
    ],
  },
  {
    key: 'customers', label: 'Customers',
    permissions: [{ key: 'customers.view', label: 'View customers' }],
  },
];

interface FormState {
  name: string;
  department: string;
}

export default function Designations() {
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [departments, setDepartments]   = useState<Department[]>([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(false);
  const [search, setSearch]   = useState('');
  const [deptFilter, setDeptFilter]   = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [addModal, setAddModal]       = useState(false);
  const [editItem, setEditItem]       = useState<Designation | null>(null);
  const [deleteItem, setDeleteItem]   = useState<Designation | null>(null);
  const [permItem, setPermItem]       = useState<Designation | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [form, setForm]       = useState<FormState>({ name: '', department: '' });
  const [saving, setSaving]   = useState(false);

  const debouncedSearch = useDebounce(search, 350);
  const LIMIT = 10;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  // Load departments for dropdowns
  useEffect(() => {
    departmentApi.list({ status: 'ACTIVE', limit: 100 }).then(res => {
      if (res.success) setDepartments(res.data);
    }).catch(() => {});
  }, []);

  const fetchDesignations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await designationApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        department: deptFilter || undefined,
        page, limit: LIMIT,
      });
      if (res.success) {
        setDesignations(res.data);
        setTotal(res.pagination.total);
      }
    } catch {
      toast.error('Failed to load designations');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, deptFilter, page]);

  useEffect(() => { fetchDesignations(); }, [fetchDesignations]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, deptFilter]);

  // ── Create ──
  const handleCreate = async () => {
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    if (!form.department)  { toast.error('Department is required'); return; }
    setSaving(true);
    try {
      const res = await designationApi.create(form.name.trim(), form.department);
      if (res.success) {
        toast.success('Designation created');
        setAddModal(false);
        setForm({ name: '', department: '' });
        fetchDesignations();
      } else { toast.error((res as { message?: string }).message ?? 'Failed'); }
    } catch { toast.error('Failed to create designation'); }
    finally { setSaving(false); }
  };

  // ── Update ──
  const handleUpdate = async () => {
    if (!editItem || !form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const res = await designationApi.update(editItem._id, { name: form.name.trim() });
      if (res.success) {
        toast.success('Designation updated');
        setEditItem(null);
        fetchDesignations();
      } else { toast.error((res as { message?: string }).message ?? 'Failed'); }
    } catch { toast.error('Failed to update'); }
    finally { setSaving(false); }
  };

  // ── Toggle Status ──
  const handleToggleStatus = async (desig: Designation) => {
    const newStatus = desig.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await designationApi.changeStatus(desig._id, newStatus);
      if (res.success) { toast.success(`Marked ${newStatus}`); fetchDesignations(); }
      else toast.error((res as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed to update status'); }
  };

  // ── Delete ──
  const handleDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      const res = await designationApi.delete(deleteItem._id);
      if (res.success) { toast.success('Designation deleted'); setDeleteItem(null); fetchDesignations(); }
      else toast.error(res.message ?? 'Failed to delete');
    } catch { toast.error('Failed to delete'); }
    finally { setSaving(false); }
  };

  // ── Set Permissions ──
  const openPermissions = (desig: Designation) => {
    setPermItem(desig);
    setSelectedPerms([...desig.permissions]);
  };

  const togglePerm = (key: string) => {
    setSelectedPerms(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSavePermissions = async () => {
    if (!permItem) return;
    setSaving(true);
    try {
      const res = await designationApi.setPermissions(permItem._id, selectedPerms);
      if (res.success) { toast.success('Permissions saved'); setPermItem(null); fetchDesignations(); }
      else toast.error((res as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed to save permissions'); }
    finally { setSaving(false); }
  };

  const getDeptName = (desig: Designation) => {
    if (typeof desig.department === 'object') return desig.department.name;
    return departments.find(d => d._id === desig.department)?.name ?? '—';
  };

  const openAdd  = () => { setForm({ name: '', department: '' }); setAddModal(true); };
  const openEdit = (d: Designation) => {
    setEditItem(d);
    setForm({ name: d.name, department: typeof d.department === 'object' ? d.department._id : d.department });
  };

  const FormFields = ({ showDept }: { showDept?: boolean }) => (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-maintext mb-1.5">Designation Name *</label>
        <input
          autoFocus
          type="text"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          placeholder="e.g. Store Manager, Cashier"
          className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
        />
      </div>
      {showDept && (
        <div>
          <label className="block text-xs font-medium text-maintext mb-1.5">Department *</label>
          <select
            value={form.department}
            onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100"
          >
            <option value="">Select department...</option>
            {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </div>
      )}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Designations"
        subtitle="Organization → Designations"
        actions={
          <>
            <button onClick={fetchDesignations} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
              <Plus size={13} /> Add Designation
            </button>
          </>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search designations..." className="w-48" />
            <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Departments</option>
              {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} total</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Name</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Department</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Permissions</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Created</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-10"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
              ) : designations.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-subtext">No designations found</td></tr>
              ) : designations.map((desig, idx) => (
                <tr key={desig._id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + idx + 1}</td>
                  <td className="px-3 py-3 font-medium text-maintext">{desig.name}</td>
                  <td className="px-3 py-3 text-maintext">{getDeptName(desig)}</td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary-50 text-primary-600 rounded-full text-[10px] font-medium">
                      <Shield size={9} /> {desig.permissions.length} permissions
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${desig.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      {desig.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-subtext hidden sm:table-cell">{formatDate(desig.createdAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => openEdit(desig)} className="p-1.5 rounded hover:bg-primary-50 text-primary-600 transition-colors" title="Edit"><Pencil size={13} /></button>
                      <button onClick={() => openPermissions(desig)} className="p-1.5 rounded hover:bg-purple-50 text-purple-500 transition-colors" title="Set Permissions"><Shield size={13} /></button>
                      <button onClick={() => handleToggleStatus(desig)} className="p-1.5 rounded hover:bg-gray-100 text-subtext transition-colors" title="Toggle Status">
                        {desig.status === 'ACTIVE' ? <ToggleRight size={15} className="text-green-500" /> : <ToggleLeft size={15} />}
                      </button>
                      <button onClick={() => setDeleteItem(desig)} className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors" title="Delete"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Page {page} of {totalPages} · {total} designations</span>
          <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
        </div>
      </div>

      {/* Add Modal */}
      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Add Designation" size="sm">
        <FormFields showDept />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setAddModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleCreate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">
            {saving ? 'Creating...' : 'Create'}
          </button>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={!!editItem} onClose={() => setEditItem(null)} title="Edit Designation" size="sm">
        <FormFields />
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-border">
          <button onClick={() => setEditItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleUpdate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </Modal>

      {/* Permissions Modal */}
      <Modal isOpen={!!permItem} onClose={() => setPermItem(null)} title={`Permissions — ${permItem?.name ?? ''}`} size="md">
        <p className="text-xs text-subtext mb-4">Select which permissions employees with this designation will have.</p>
        <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
          {PERMISSION_GROUPS.map(group => (
            <div key={group.key}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-maintext">{group.label}</p>
                <div className="flex gap-2">
                  <button onClick={() => setSelectedPerms(prev => [...new Set([...prev, ...group.permissions.map(p => p.key)])])} className="text-[10px] text-primary-600 hover:underline">All</button>
                  <button onClick={() => setSelectedPerms(prev => prev.filter(k => !group.permissions.map(p => p.key).includes(k)))} className="text-[10px] text-subtext hover:underline">None</button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {group.permissions.map(perm => (
                  <label key={perm.key} className="flex items-center gap-2 p-2 rounded-lg border border-border hover:bg-gray-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm.key)}
                      onChange={() => togglePerm(perm.key)}
                      className="accent-primary-600 w-3.5 h-3.5"
                    />
                    <span className="text-xs text-maintext">{perm.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
          <span className="text-xs text-subtext">{selectedPerms.length} selected</span>
          <div className="flex gap-2">
            <button onClick={() => setPermItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
            <button onClick={handleSavePermissions} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Permissions'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={!!deleteItem} onClose={() => setDeleteItem(null)} title="Delete Designation" size="sm">
        <p className="text-sm text-maintext mb-4">
          Are you sure you want to delete <strong>{deleteItem?.name}</strong>?
        </p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteItem(null)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium disabled:opacity-60">
            {saving ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
