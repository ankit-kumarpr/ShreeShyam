import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Save, Plus, X, FileText, Image } from 'lucide-react';
import toast from 'react-hot-toast';
import { staffApi } from '../../services/staffService';
import type { CreateEmployeePayload, DocumentEntry } from '../../services/staffService';
import { departmentApi, designationApi } from '../../services/orgService';
import type { Department, Designation } from '../../services/orgService';

// ── Helpers ───────────────────────────────────────────────────────────────────
const isValidPhone  = (v: string) => /^\d{10}$/.test(v.trim());
const isValidPin    = (v: string) => /^\d{6}$/.test(v.trim());
const isValidEmail  = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const formatBytes   = (b: number) => b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;

const empty = (): CreateEmployeePayload => ({
  name: '', email: '', phone: '', password: '',
  department: '', designation: '', status: 'ACTIVE',
  address: { street: '', locality: '', city: '', state: '', pincode: '', landmark: '' },
  grant: [], deny: [], documents: [],
});

export default function AddEmployee() {
  const navigate = useNavigate();
  const fileRef  = useRef<HTMLInputElement>(null);

  const [form, setForm]       = useState<CreateEmployeePayload>(empty());
  const [docs, setDocs]       = useState<DocumentEntry[]>([]);
  const [docNameInput, setDocNameInput] = useState('');
  const [pendingFile, setPendingFile]   = useState<File | null>(null);

  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [errors, setErrors]   = useState<Record<string, string>>({});

  const [departments, setDepartments]   = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);

  useEffect(() => {
    departmentApi.list({ status: 'ACTIVE', limit: 100 })
      .then(r => { if (r.success) setDepartments(r.data); }).catch(() => {});
  }, []);

  const loadDesignations = useCallback(async (deptId: string) => {
    if (!deptId) { setDesignations([]); return; }
    const r = await designationApi.listByDepartment(deptId).catch(() => ({ success: false, data: [] as Designation[] }));
    if (r.success) setDesignations(r.data);
  }, []);

  const set = (key: keyof CreateEmployeePayload, val: unknown) => {
    setForm(f => ({ ...f, [key]: val }));
    setErrors(e => { const n = { ...e }; delete n[key]; return n; });
  };

  const setAddr = (key: keyof CreateEmployeePayload['address'], val: string) => {
    setForm(f => ({ ...f, address: { ...f.address, [key]: val } }));
    setErrors(e => { const n = { ...e }; delete n[key]; return n; });
  };

  // ── File pick ──
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    // Auto-fill name from filename without extension
    setDocNameInput(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
    e.target.value = '';
  };

  const addDocument = () => {
    if (!pendingFile) { toast.error('Select a file first'); return; }
    const name = docNameInput.trim() || pendingFile.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    if (docs.length >= 10) { toast.error('Maximum 10 documents allowed'); return; }
    setDocs(d => [...d, { name, file: pendingFile }]);
    setPendingFile(null);
    setDocNameInput('');
  };

  const removeDoc = (idx: number) => setDocs(d => d.filter((_, i) => i !== idx));

  // ── Validate ──
  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim())                e.name        = 'Name is required';
    if (!isValidEmail(form.email))        e.email       = 'Enter a valid email';
    if (!isValidPhone(form.phone))        e.phone       = 'Phone must be exactly 10 digits';
    if (form.password.length < 6)         e.password    = 'Password must be at least 6 characters';
    if (!form.department)                 e.department  = 'Select a department';
    if (!form.designation)                e.designation = 'Select a designation';
    if (!form.address.street.trim())      e.street      = 'Street is required';
    if (!form.address.locality.trim())    e.locality    = 'Locality is required';
    if (!form.address.city.trim())        e.city        = 'City is required';
    if (!form.address.state.trim())       e.state       = 'State is required';
    if (!isValidPin(form.address.pincode)) e.pincode    = 'Pincode must be exactly 6 digits';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Submit ──
  const handleSubmit = async () => {
    if (!validate()) { toast.error('Please fix the errors below'); return; }
    setSaving(true);
    try {
      const r = await staffApi.create({ ...form, documents: docs });
      if (r.success) {
        toast.success('Employee created successfully');
        navigate('/dashboard/staff');
      } else {
        toast.error((r as { message?: string }).message ?? 'Failed to create employee');
      }
    } catch { toast.error('Something went wrong'); }
    finally { setSaving(false); }
  };

  const inputCls = (key?: string) =>
    `w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
      key && errors[key]
        ? 'border-red-400 focus:ring-red-100 bg-red-50'
        : 'border-border focus:ring-primary-100 focus:border-primary-500'
    }`;

  const labelCls = 'block text-xs font-medium text-maintext mb-1.5';
  const errCls   = 'text-xs text-red-500 mt-1';

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/dashboard/staff')} className="p-2 rounded-lg border border-border hover:bg-gray-50 text-subtext transition-colors">
          <ArrowLeft size={16} />
        </button>
        <div>
          <p className="text-xs text-subtext">Staff Management</p>
          <h1 className="text-xl font-bold text-maintext">Add New Employee</h1>
        </div>
        <button onClick={handleSubmit} disabled={saving} className="ml-auto flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60 transition-colors">
          <Save size={14} /> {saving ? 'Saving...' : 'Save Employee'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* ── Left col ── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Basic Info */}
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h2 className="text-sm font-semibold text-maintext mb-4 pb-3 border-b border-border">Basic Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div>
                <label className={labelCls}>Full Name *</label>
                <input type="text" value={form.name} onChange={e => set('name', e.target.value)} placeholder="John Smith" className={inputCls('name')} />
                {errors.name && <p className={errCls}>{errors.name}</p>}
              </div>

              <div>
                <label className={labelCls}>Email Address *</label>
                <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="john@company.com" className={inputCls('email')} />
                {errors.email && <p className={errCls}>{errors.email}</p>}
              </div>

              <div>
                <label className={labelCls}>Phone Number * <span className="text-subtext font-normal">(10 digits)</span></label>
                <input
                  type="text" maxLength={10}
                  value={form.phone}
                  onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 10); set('phone', v); }}
                  placeholder="9876543210"
                  className={inputCls('phone')}
                />
                <p className={`text-[10px] mt-1 ${form.phone.length === 10 ? 'text-green-500' : 'text-subtext'}`}>{form.phone.length}/10</p>
                {errors.phone && <p className={errCls}>{errors.phone}</p>}
              </div>

              <div>
                <label className={labelCls}>Password * <span className="text-subtext font-normal">(min 6 chars)</span></label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => set('password', e.target.value)}
                    placeholder="••••••••"
                    className={`${inputCls('password')} pr-10`}
                  />
                  <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-subtext hover:text-maintext">
                    {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {errors.password && <p className={errCls}>{errors.password}</p>}
              </div>

            </div>
          </div>

          {/* Address */}
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h2 className="text-sm font-semibold text-maintext mb-4 pb-3 border-b border-border">Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {([
                ['Street *',   'street',   '123 Main Street'],
                ['Locality *', 'locality', 'Downtown'],
                ['City *',     'city',     'Mumbai'],
                ['State *',    'state',    'Maharashtra'],
              ] as [string, keyof CreateEmployeePayload['address'], string][]).map(([label, key, ph]) => (
                <div key={key}>
                  <label className={labelCls}>{label}</label>
                  <input type="text" value={form.address[key] ?? ''} onChange={e => setAddr(key, e.target.value)} placeholder={ph} className={inputCls(key)} />
                  {errors[key] && <p className={errCls}>{errors[key]}</p>}
                </div>
              ))}

              <div>
                <label className={labelCls}>Pincode * <span className="text-subtext font-normal">(6 digits)</span></label>
                <input
                  type="text" maxLength={6}
                  value={form.address.pincode}
                  onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setAddr('pincode', v); }}
                  placeholder="400001"
                  className={inputCls('pincode')}
                />
                <p className={`text-[10px] mt-1 ${form.address.pincode.length === 6 ? 'text-green-500' : 'text-subtext'}`}>{form.address.pincode.length}/6</p>
                {errors.pincode && <p className={errCls}>{errors.pincode}</p>}
              </div>

              <div>
                <label className={labelCls}>Landmark <span className="text-subtext font-normal">(optional)</span></label>
                <input type="text" value={form.address.landmark ?? ''} onChange={e => setAddr('landmark', e.target.value)} placeholder="Near City Mall" className={inputCls()} />
              </div>

            </div>
          </div>

          {/* Documents — optional */}
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
              <div>
                <h2 className="text-sm font-semibold text-maintext">Documents <span className="text-subtext font-normal">(optional)</span></h2>
                <p className="text-xs text-subtext mt-0.5">Aadhaar, offer letter, certificates — JPG, PNG, PDF · Max 8 MB each</p>
              </div>
              <span className="text-xs text-subtext">{docs.length}/10</span>
            </div>

            {/* Added documents list */}
            {docs.length > 0 && (
              <div className="space-y-2 mb-4">
                {docs.map((doc, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-gray-50">
                    <div className="w-8 h-8 rounded-lg bg-white border border-border flex items-center justify-center flex-shrink-0">
                      {doc.file.type === 'application/pdf'
                        ? <FileText size={14} className="text-red-500" />
                        : <Image size={14} className="text-primary-600" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-maintext truncate">{doc.name}</p>
                      <p className="text-[10px] text-subtext">{doc.file.name} · {formatBytes(doc.file.size)}</p>
                    </div>
                    <button onClick={() => removeDoc(idx)} className="p-1 rounded hover:bg-red-50 text-subtext hover:text-red-500 transition-colors flex-shrink-0">
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add new document row */}
            {docs.length < 10 && (
              <div className="border-2 border-dashed border-border rounded-xl p-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  {/* File picker */}
                  <div className="flex-1">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-lg border transition-colors ${
                        pendingFile ? 'border-primary-400 bg-primary-50 text-primary-600' : 'border-border hover:bg-gray-50 text-subtext'
                      }`}
                    >
                      {pendingFile
                        ? <><FileText size={13} /> <span className="truncate">{pendingFile.name}</span> <span className="flex-shrink-0 text-subtext">({formatBytes(pendingFile.size)})</span></>
                        : <><Plus size={13} /> Choose file...</>
                      }
                    </button>
                  </div>

                  {/* Document name */}
                  <div className="flex-1">
                    <input
                      type="text"
                      value={docNameInput}
                      onChange={e => setDocNameInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addDocument()}
                      placeholder="Document name (e.g. Aadhaar Card)"
                      className="w-full px-3 py-2 text-xs border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={addDocument}
                    disabled={!pendingFile}
                    className="px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-40 transition-colors flex-shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* ── Right col ── */}
        <div>
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h2 className="text-sm font-semibold text-maintext mb-4 pb-3 border-b border-border">Organization</h2>
            <div className="space-y-3">

              <div>
                <label className={labelCls}>Department *</label>
                <select
                  value={form.department}
                  onChange={e => { set('department', e.target.value); set('designation', ''); loadDesignations(e.target.value); }}
                  className={inputCls('department')}
                >
                  <option value="">Select department...</option>
                  {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
                {errors.department && <p className={errCls}>{errors.department}</p>}
              </div>

              <div>
                <label className={labelCls}>Designation *</label>
                <select
                  value={form.designation}
                  onChange={e => set('designation', e.target.value)}
                  disabled={!form.department}
                  className={`${inputCls('designation')} disabled:bg-gray-50 disabled:text-subtext`}
                >
                  <option value="">Select designation...</option>
                  {designations.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
                {form.department && designations.length === 0 && (
                  <p className="text-[10px] text-orange-500 mt-1">No active designations in this department</p>
                )}
                {errors.designation && <p className={errCls}>{errors.designation}</p>}
              </div>

              <div>
                <label className={labelCls}>Status</label>
                <select value={form.status} onChange={e => set('status', e.target.value)} className={inputCls()}>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
