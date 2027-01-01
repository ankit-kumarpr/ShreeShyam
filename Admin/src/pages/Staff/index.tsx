import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Shield, RefreshCw, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { staffApi } from '../../services/staffService';
import type { Employee, UpdateEmployeePayload } from '../../services/staffService';
import { departmentApi, designationApi } from '../../services/orgService';
import type { Department, Designation } from '../../services/orgService';
import PageHeader from '../../components/layout/PageHeader';
import Modal from '../../components/common/Modal';
import Drawer from '../../components/common/Drawer';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate, getInitials } from '../../utils/formatters';

const PERMISSION_GROUPS = [
  {
    key: 'org', label: 'Organization',
    permissions: [
      { key: 'departments.view', label: 'View departments' },
      { key: 'departments.create', label: 'Create department' },
      { key: 'departments.edit', label: 'Edit department' },
      { key: 'departments.status', label: 'Change department status' },
      { key: 'departments.delete', label: 'Delete department' },
      { key: 'designations.view', label: 'View designations' },
      { key: 'designations.create', label: 'Create designation' },
      { key: 'designations.edit', label: 'Edit designation' },
      { key: 'designations.status', label: 'Change designation status' },
      { key: 'designations.delete', label: 'Delete designation' },
      { key: 'designations.permissions', label: 'Set designation permissions' },
      { key: 'staff.view', label: 'View employees' },
      { key: 'staff.create', label: 'Create employee' },
      { key: 'staff.edit', label: 'Edit employee' },
      { key: 'staff.delete', label: 'Delete employee' },
      { key: 'staff.permissions', label: 'Assign employee permissions' },
      { key: 'staff.status', label: 'Change employee status' },
    ],
  },
  {
    key: 'orders', label: 'Orders',
    permissions: [
      { key: 'orders.view', label: 'View orders' },
      { key: 'orders.update_status', label: 'Update order status' },
      { key: 'orders.collect_payment', label: 'Record COD payment' },
    ],
  },
  {
    key: 'customers', label: 'Customers',
    permissions: [{ key: 'customers.view', label: 'View customers' }],
  },
];

function StatusPill({ status }: { status: string }) {
  const cls = status === 'ACTIVE' ? 'bg-green-100 text-green-700' : status === 'INACTIVE' ? 'bg-gray-100 text-gray-600' : 'bg-red-100 text-red-700';
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>{status}</span>;
}

const LIMIT = 10;

export default function Staff() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(false);
  const [search, setSearch]       = useState('');
  const [deptFilter, setDeptFilter]     = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [departments, setDepartments]   = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);

  const [selected, setSelected]       = useState<Employee | null>(null);
  const [detailDrawer, setDetailDrawer] = useState(false);
  const [editModal, setEditModal]     = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [permModal, setPermModal]     = useState(false);

  const [editForm, setEditForm] = useState<UpdateEmployeePayload>({});
  const [showPwd, setShowPwd]   = useState(false);
  const [permGrant, setPermGrant] = useState<string[]>([]);
  const [permDeny, setPermDeny]   = useState<string[]>([]);
  const [saving, setSaving]       = useState(false);

  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  useEffect(() => {
    departmentApi.list({ status: 'ACTIVE', limit: 100 }).then(r => { if (r.success) setDepartments(r.data); }).catch(() => {});
  }, []);

  const loadDesig = useCallback(async (deptId: string) => {
    if (!deptId) { setDesignations([]); return; }
    const r = await designationApi.listByDepartment(deptId).catch(() => ({ success: false, data: [] as Designation[] }));
    if (r.success) setDesignations(r.data);
  }, []);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const r = await staffApi.list({ search: debouncedSearch || undefined, status: statusFilter || undefined, department: deptFilter || undefined, page, limit: LIMIT });
      if (r.success) { setEmployees(r.data); setTotal(r.pagination.total); }
      else toast.error(r.message ?? 'Failed to load');
    } catch { toast.error('Failed to load staff'); }
    finally { setLoading(false); }
  }, [debouncedSearch, statusFilter, deptFilter, page]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, deptFilter]);

  const openEdit = (emp: Employee) => {
    setSelected(emp);
    setEditForm({ name: emp.name, phone: emp.phone, department: emp.department?._id ?? '', designation: emp.designation?._id ?? '', status: emp.status });
    if (emp.department?._id) loadDesig(emp.department._id);
    setShowPwd(false);
    setEditModal(true);
  };

  const openPerms = (emp: Employee) => {
    setSelected(emp);
    setPermGrant([...(emp.effective?.grant ?? [])]);
    setPermDeny([...(emp.effective?.deny ?? [])]);
    setPermModal(true);
  };

  const handleUpdate = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const payload = { ...editForm };
      if (!payload.password) delete payload.password;
      const r = await staffApi.update(selected._id, payload);
      if (r.success) { toast.success('Employee updated'); setEditModal(false); fetchEmployees(); }
      else toast.error((r as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Update failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const r = await staffApi.delete(selected._id);
      if (r.success) { toast.success('Employee deleted'); setDeleteModal(false); setSelected(null); fetchEmployees(); }
      else toast.error(r.message ?? 'Delete failed');
    } catch { toast.error('Delete failed'); }
    finally { setSaving(false); }
  };

  const handleSavePerms = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const r = await staffApi.setPermissions(selected._id, permGrant, permDeny);
      if (r.success) { toast.success('Permissions saved'); setPermModal(false); fetchEmployees(); }
      else toast.error((r as { message?: string }).message ?? 'Failed');
    } catch { toast.error('Failed to save permissions'); }
    finally { setSaving(false); }
  };

  const toggleGrant = (key: string) => {
    setPermGrant(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]);
    setPermDeny(p => p.filter(k => k !== key));
  };
  const toggleDeny = (key: string) => {
    setPermDeny(p => p.includes(key) ? p.filter(k => k !== key) : [...p, key]);
    setPermGrant(p => p.filter(k => k !== key));
  };

  const inputCls = 'w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500';

  return (
    <div>
      <PageHeader
        title="Staff Management"
        subtitle="Manage your company employees"
        actions={
          <>
            <button onClick={fetchEmployees} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button onClick={() => navigate('/dashboard/staff/add')} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
              <Plus size={13} /> Add Employee
            </button>
          </>
        }
      />

      <div className="bg-white rounded-xl border border-border shadow-card">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search employees..." className="w-48" />
            <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Departments</option>
              {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 text-xs border border-border rounded-lg bg-white text-maintext focus:outline-none">
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-subtext">{total} employees</span>
            <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">#</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Employee</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Department</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Designation</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Phone</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Joined</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center"><div className="flex justify-center"><div className="w-5 h-5 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" /></div></td></tr>
              ) : employees.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-subtext">No employees found</td></tr>
              ) : employees.map((emp, idx) => (
                <tr key={emp._id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-subtext">{(page - 1) * LIMIT + idx + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-xs font-bold flex-shrink-0">{getInitials(emp.name)}</div>
                      <div>
                        <p className="font-medium text-maintext">{emp.name}</p>
                        <p className="text-subtext text-[10px]">{emp.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-maintext hidden md:table-cell">{emp.department?.name ?? '—'}</td>
                  <td className="px-3 py-3 text-maintext hidden md:table-cell">{emp.designation?.name ?? '—'}</td>
                  <td className="px-3 py-3 text-maintext hidden sm:table-cell">{emp.phone}</td>
                  <td className="px-3 py-3"><StatusPill status={emp.status} /></td>
                  <td className="px-3 py-3 text-subtext hidden lg:table-cell">{formatDate(emp.createdAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => { setSelected(emp); setDetailDrawer(true); }} title="View" className="p-1.5 rounded hover:bg-gray-100 text-subtext transition-colors"><Eye size={13} /></button>
                      <button onClick={() => openEdit(emp)} title="Edit" className="p-1.5 rounded hover:bg-primary-50 text-primary-600 transition-colors"><Pencil size={13} /></button>
                      <button onClick={() => openPerms(emp)} title="Permissions" className="p-1.5 rounded hover:bg-purple-50 text-purple-500 transition-colors"><Shield size={13} /></button>
                      <button onClick={() => { setSelected(emp); setDeleteModal(true); }} title="Delete" className="p-1.5 rounded hover:bg-red-50 text-red-500 transition-colors"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Page {page} of {totalPages} · {total} employees</span>
          <Pagination currentPage={page} totalPages={totalPages} onNext={() => setPage(p => p + 1)} onPrev={() => setPage(p => p - 1)} canGoNext={page < totalPages} canGoPrev={page > 1} />
        </div>
      </div>

      {/* Detail Drawer */}
      <Drawer isOpen={detailDrawer} onClose={() => setDetailDrawer(false)} title="Employee Details">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-xl font-bold">{getInitials(selected.name)}</div>
              <div>
                <h3 className="text-base font-semibold text-maintext">{selected.name}</h3>
                <p className="text-xs text-subtext">{selected.email}</p>
                <StatusPill status={selected.status} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
              {([['Phone', selected.phone], ['Department', selected.department?.name ?? '—'], ['Designation', selected.designation?.name ?? '—'], ['Joined', formatDate(selected.createdAt)], ['City', selected.address?.city ?? '—'], ['State', selected.address?.state ?? '—']] as [string, string][]).map(([l, v]) => (
                <div key={l}><p className="text-[10px] text-subtext">{l}</p><p className="text-xs font-medium text-maintext">{v}</p></div>
              ))}
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs font-semibold text-maintext mb-2">Effective Permissions ({selected.permissions.length})</p>
              {selected.permissions.length === 0 ? (
                <p className="text-xs text-subtext">No permissions assigned</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {selected.permissions.map(p => <span key={p} className="px-1.5 py-0.5 bg-primary-50 text-primary-600 text-[10px] font-medium rounded">{p}</span>)}
                </div>
              )}
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs font-semibold text-maintext mb-1">Address</p>
              <p className="text-xs text-subtext">{[selected.address?.street, selected.address?.locality, selected.address?.city, selected.address?.state, selected.address?.pincode].filter(Boolean).join(', ')}</p>
            </div>
            <div className="flex gap-2 pt-2 border-t border-border">
              <button onClick={() => { setDetailDrawer(false); openEdit(selected); }} className="flex-1 py-2 text-xs font-medium border border-border rounded-lg hover:bg-gray-50 text-maintext flex items-center justify-center gap-1"><Pencil size={12} />Edit</button>
              <button onClick={() => { setDetailDrawer(false); openPerms(selected); }} className="flex-1 py-2 text-xs font-medium border border-purple-200 rounded-lg hover:bg-purple-50 text-purple-600 flex items-center justify-center gap-1"><Shield size={12} />Permissions</button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Edit Modal */}
      <Modal isOpen={editModal} onClose={() => setEditModal(false)} title={`Edit — ${selected?.name ?? ''}`} size="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="block text-xs font-medium text-maintext mb-1">Full Name</label><input type="text" value={editForm.name ?? ''} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} className={inputCls} /></div>
          <div><label className="block text-xs font-medium text-maintext mb-1">Phone</label><input type="text" value={editForm.phone ?? ''} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} className={inputCls} /></div>
          <div>
            <label className="block text-xs font-medium text-maintext mb-1">Department</label>
            <select value={editForm.department ?? ''} onChange={e => { setEditForm(f => ({ ...f, department: e.target.value, designation: '' })); loadDesig(e.target.value); }} className={inputCls}>
              <option value="">Select...</option>
              {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-maintext mb-1">Designation</label>
            <select value={editForm.designation ?? ''} onChange={e => setEditForm(f => ({ ...f, designation: e.target.value }))} disabled={!editForm.department} className={`${inputCls} disabled:bg-gray-50`}>
              <option value="">Select...</option>
              {designations.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-maintext mb-1">Status</label>
            <select value={editForm.status ?? 'ACTIVE'} onChange={e => setEditForm(f => ({ ...f, status: e.target.value as Employee['status'] }))} className={inputCls}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-maintext mb-1">New Password <span className="text-subtext">(leave blank to keep)</span></label>
            <div className="relative">
              <input type={showPwd ? 'text' : 'password'} value={editForm.password ?? ''} onChange={e => setEditForm(f => ({ ...f, password: e.target.value }))} placeholder="••••••••" className={`${inputCls} pr-9`} />
              <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-subtext">{showPwd ? <EyeOff size={13} /> : <Eye size={13} />}</button>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
          <button onClick={() => setEditModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleUpdate} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">{saving ? 'Saving...' : 'Save Changes'}</button>
        </div>
      </Modal>

      {/* Permissions Modal */}
      <Modal isOpen={permModal} onClose={() => setPermModal(false)} title={`Permissions — ${selected?.name ?? ''}`} size="md">
        <p className="text-xs text-subtext mb-3">Base from designation <strong>{selected?.designation?.name ?? '—'}</strong>. Use Grant/Deny to override per employee.</p>
        <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
          {PERMISSION_GROUPS[0].permissions.map(perm => {
            const isBase  = selected?.effective?.base?.includes(perm.key) ?? false;
            const isGrant = permGrant.includes(perm.key);
            const isDeny  = permDeny.includes(perm.key);
            return (
              <div key={perm.key} className={`flex items-center justify-between p-2 rounded-lg border transition-colors ${isGrant ? 'border-green-200 bg-green-50' : isDeny ? 'border-red-200 bg-red-50' : isBase ? 'border-primary-100 bg-primary-50/40' : 'border-border'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs text-maintext truncate">{perm.label}</span>
                  {isBase && !isGrant && !isDeny && <span className="text-[9px] px-1 bg-primary-100 text-primary-600 rounded flex-shrink-0">base</span>}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => toggleGrant(perm.key)} className={`px-2 py-0.5 text-[10px] font-medium rounded ${isGrant ? 'bg-green-500 text-white' : 'bg-gray-100 text-subtext hover:bg-green-100 hover:text-green-600'}`}>+</button>
                  <button onClick={() => toggleDeny(perm.key)} className={`px-2 py-0.5 text-[10px] font-medium rounded ${isDeny ? 'bg-red-500 text-white' : 'bg-gray-100 text-subtext hover:bg-red-100 hover:text-red-600'}`}>−</button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
          <span className="text-xs text-subtext">{permGrant.length} granted · {permDeny.length} denied</span>
          <div className="flex gap-2">
            <button onClick={() => setPermModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
            <button onClick={handleSavePerms} disabled={saving} className="px-4 py-2 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-60">{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={deleteModal} onClose={() => setDeleteModal(false)} title="Delete Employee" size="sm">
        <p className="text-sm text-maintext mb-4">Delete <strong>{selected?.name}</strong>? This cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteModal(false)} className="px-4 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext">Cancel</button>
          <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium disabled:opacity-60">{saving ? 'Deleting...' : 'Delete'}</button>
        </div>
      </Modal>
    </div>
  );
}
