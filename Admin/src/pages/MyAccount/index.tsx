import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import { Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiUpdateProfile, getAccessToken } from '../../services/authService';
import { formatDate, getInitials } from '../../utils/formatters';

const inputClass =
  'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-100';

export default function MyAccount() {
  const { user, isAdmin, isSuperAdmin, updateUser } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [passwords, setPasswords] = useState({ current: '', newPass: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm({ name: user.name ?? '', email: user.email ?? '', phone: user.phone ?? '' });
  }, [user]);

  const roleLabel = isSuperAdmin ? 'Super Admin' : isAdmin ? 'Admin' : (user?.designation?.name ?? 'Employee');
  const address = user?.address;
  const addressText = address
    ? [address.street, address.locality, address.city, address.state, address.pincode].filter(Boolean).join(', ')
    : '';

  const saveProfile = async () => {
    const token = getAccessToken();
    if (!token) return toast.error('Please log in again');
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      return toast.error('Name, email and phone are required');
    }
    setSaving(true);
    try {
      const res = await apiUpdateProfile(token, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });
      if (!res.success || !res.data) throw new Error(res.message || 'Could not update profile');
      updateUser(res.data);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    const token = getAccessToken();
    if (!token) return toast.error('Please log in again');
    if (!passwords.current) return toast.error('Enter your current password');
    if (passwords.newPass.length < 6) return toast.error('New password must be at least 6 characters');
    if (passwords.newPass !== passwords.confirm) return toast.error('Passwords do not match');
    setChanging(true);
    try {
      const res = await apiUpdateProfile(token, {
        currentPassword: passwords.current,
        newPassword: passwords.newPass,
      });
      if (!res.success) throw new Error(res.message || 'Could not change password');
      if (res.data) updateUser(res.data);
      setPasswords({ current: '', newPass: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not change password');
    } finally {
      setChanging(false);
    }
  };

  if (!user) {
    return <div className="bg-white rounded-xl border border-border p-8 text-sm text-subtext">Loading your profile...</div>;
  }

  return (
    <div>
      <PageHeader title="My Account" subtitle="Your logged-in profile" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-border shadow-card p-5">
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-primary-600 flex items-center justify-center text-white text-2xl font-bold mb-4">
              {getInitials(user.name)}
            </div>
            <h3 className="text-base font-semibold text-maintext">{user.name}</h3>
            <p className="text-xs text-subtext">{user.email}</p>
            <span className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-50 text-primary-600">{roleLabel}</span>
          </div>

          <div className="mt-5 pt-5 border-t border-border space-y-3">
            {[
              { label: 'Phone', value: user.phone || '—' },
              { label: 'Role', value: roleLabel },
              { label: 'Department', value: user.department?.name || '—' },
              { label: 'Designation', value: user.designation?.name || '—' },
              { label: 'Status', value: user.status },
              { label: 'Joined', value: user.createdAt ? formatDate(user.createdAt) : '—' },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-3 text-xs">
                <span className="text-subtext">{label}</span>
                <span className="font-medium text-maintext text-right">{value}</span>
              </div>
            ))}
            {addressText && (
              <div className="pt-2">
                <p className="text-xs text-subtext mb-1">Address</p>
                <p className="text-xs font-medium text-maintext">{addressText}</p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-4 border-b border-border pb-3">Personal information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-maintext mb-1.5">Full name</label>
                <input className={inputClass} value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-maintext mb-1.5">Email</label>
                <input className={inputClass} value={form.email} onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-maintext mb-1.5">Phone</label>
                <input className={inputClass} value={form.phone} onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end mt-4">
              <button onClick={saveProfile} disabled={saving} className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60">
                <Save size={13} /> {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-border shadow-card p-5">
            <h3 className="text-sm font-semibold text-maintext mb-4 border-b border-border pb-3">Change password</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { label: 'Current password', key: 'current' as const },
                { label: 'New password', key: 'newPass' as const },
                { label: 'Confirm password', key: 'confirm' as const },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-maintext mb-1.5">{label}</label>
                  <input
                    type="password"
                    value={passwords[key]}
                    onChange={e => setPasswords(prev => ({ ...prev, [key]: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4">
              <button onClick={changePassword} disabled={changing} className="px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60">
                {changing ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
