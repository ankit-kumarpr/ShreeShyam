import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import { prepareUploadImage } from '../../utils/compressImage';
import { contentApi, contentError, type CompanyProfile } from '../../services/contentService';

const inputClass =
  'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-100';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

const empty: CompanyProfile = {
  companyName: '',
  tagline: '',
  logo: '',
  email: '',
  phone: '',
  alternatePhone: '',
  website: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  gstNumber: '',
  formattedAddress: '',
  accountHolderName: '',
  bankName: '',
  accountNumber: '',
  ifsc: '',
  branch: '',
  upiId: '',
};

const FIELDS: { key: keyof CompanyProfile; label: string; span?: string }[] = [
  { key: 'companyName', label: 'Company name' },
  { key: 'tagline', label: 'Tagline' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'alternatePhone', label: 'Alternate phone' },
  { key: 'website', label: 'Website' },
  { key: 'gstNumber', label: 'GST number' },
  { key: 'country', label: 'Country' },
  { key: 'addressLine1', label: 'Address line 1', span: 'sm:col-span-2' },
  { key: 'addressLine2', label: 'Address line 2', span: 'sm:col-span-2' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'pincode', label: 'Pincode' },
];

const BANK_FIELDS: { key: keyof CompanyProfile; label: string }[] = [
  { key: 'accountHolderName', label: 'Account holder name' },
  { key: 'bankName', label: 'Bank name' },
  { key: 'accountNumber', label: 'Account number' },
  { key: 'ifsc', label: 'IFSC' },
  { key: 'branch', label: 'Branch' },
  { key: 'upiId', label: 'UPI ID' },
];

export default function CompanyProfilePage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<CompanyProfile>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await contentApi.getCompany();
      if (!res.success) throw new Error(contentError(res, 'Could not load company profile'));
      setForm({ ...empty, ...res.data });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load company profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setField = (key: keyof CompanyProfile, value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const { logo: _logo, formattedAddress: _address, ...payload } = form;
      const res = await contentApi.saveCompany(payload);
      if (!res.success) throw new Error(contentError(res, 'Could not save company profile'));
      setForm({ ...empty, ...res.data });
      toast.success('Company profile saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save company profile');
    } finally {
      setSaving(false);
    }
  };

  const onLogo = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const prepared = await prepareUploadImage(file, 800);
      const res = await contentApi.uploadLogo(prepared);
      if (!res.success) throw new Error(contentError(res, 'Could not upload logo'));
      setForm(prev => ({ ...prev, logo: res.data.logo }));
      toast.success('Logo updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not upload logo');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removeLogo = async () => {
    setUploading(true);
    try {
      const res = await contentApi.removeLogo();
      if (!res.success) throw new Error(contentError(res, 'Could not remove logo'));
      setForm(prev => ({ ...prev, logo: '' }));
      toast.success('Logo removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove logo');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Company Profile"
        subtitle="Logo, address, GST and bank details used across the app"
        actions={
          <button
            onClick={save}
            disabled={saving || loading}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60"
          >
            <Save size={13} /> {saving ? 'Saving...' : 'Save profile'}
          </button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-border p-8 text-sm text-subtext">Loading company profile...</div>
      ) : (
        <div className="space-y-5">
          <section className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-4">Logo</h3>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-xl border border-border bg-gray-50 overflow-hidden flex items-center justify-center">
                {form.logo ? <img src={form.logo} alt="Company logo" className="w-full h-full object-contain" /> : <ImagePlus size={22} className="text-subtext" />}
              </div>
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => onLogo(e.target.files?.[0] ?? null)} />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-2 text-xs font-medium border border-border rounded-lg hover:bg-gray-50 disabled:opacity-60"
                >
                  {uploading ? 'Uploading...' : form.logo ? 'Change logo' : 'Upload logo'}
                </button>
                {form.logo && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={removeLogo}
                    className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-600 border border-red-100 rounded-lg hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                )}
              </div>
            </div>
            <p className="text-[11px] text-subtext mt-2">JPG, PNG or WebP, up to 2 MB.</p>
          </section>

          <section className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-4">Company details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {FIELDS.map(field => (
                <div key={field.key} className={field.span ?? ''}>
                  <label className={labelClass}>{field.label}</label>
                  <input className={inputClass} value={form[field.key]} onChange={e => setField(field.key, e.target.value)} />
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-1">Account details</h3>
            <p className="text-xs text-subtext mb-4">Bank details stay in admin and are not shown in the customer app.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {BANK_FIELDS.map(field => (
                <div key={field.key}>
                  <label className={labelClass}>{field.label}</label>
                  <input className={inputClass} value={form[field.key]} onChange={e => setField(field.key, e.target.value)} />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
