import { useState } from 'react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import { Save } from 'lucide-react';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState({
    storeName: 'GrocerEase',
    storeEmail: 'admin@grocerease.com',
    storePhone: '+1 (555) 000-1234',
    storeAddress: '123 Grocery Lane, San Francisco, CA 94102',
    currency: 'USD',
    timezone: 'America/New_York',
    orderNotifications: true,
    stockNotifications: true,
    deliveryNotifications: true,
    emailNotifications: true,
    language: 'en',
    dateFormat: 'MM/DD/YYYY',
  });

  const handleSave = () => {
    localStorage.setItem('grocer_settings', JSON.stringify(settings));
    toast.success('Settings saved successfully');
  };

  const tabs = [
    { id: 'general', label: 'General' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'currency', label: 'Currency & Region' },
    { id: 'profile', label: 'Profile Settings' },
  ];

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Manage your store preferences"
        actions={
          <button onClick={handleSave} className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors">
            <Save size={13} /> Save Changes
          </button>
        }
      />

      <div className="flex flex-col md:flex-row gap-5">
        {/* Tab nav */}
        <div className="md:w-48 flex-shrink-0">
          <div className="bg-white rounded-xl border border-border shadow-card overflow-hidden">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full text-left px-4 py-3 text-sm border-b border-border last:border-0 transition-colors ${activeTab === tab.id ? 'bg-primary-50 text-primary-600 font-semibold' : 'text-maintext hover:bg-gray-50'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 bg-white rounded-xl border border-border shadow-card p-5">
          {activeTab === 'general' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-maintext border-b border-border pb-3">Store Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Store Name', key: 'storeName' },
                  { label: 'Store Email', key: 'storeEmail' },
                  { label: 'Store Phone', key: 'storePhone' },
                ].map(({ label, key }) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-maintext mb-1.5">{label}</label>
                    <input
                      type="text"
                      value={settings[key as keyof typeof settings] as string}
                      onChange={e => setSettings(prev => ({ ...prev, [key]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
                    />
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-maintext mb-1.5">Store Address</label>
                  <textarea
                    value={settings.storeAddress}
                    onChange={e => setSettings(prev => ({ ...prev, storeAddress: e.target.value }))}
                    rows={2}
                    className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500 resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-maintext border-b border-border pb-3">Notification Preferences</h3>
              <div className="space-y-3">
                {[
                  { key: 'orderNotifications', label: 'Order Notifications', desc: 'Get notified when new orders are placed' },
                  { key: 'stockNotifications', label: 'Stock Alerts', desc: 'Get notified when stock is low or critical' },
                  { key: 'deliveryNotifications', label: 'Delivery Updates', desc: 'Get notified about delivery status changes' },
                  { key: 'emailNotifications', label: 'Email Notifications', desc: 'Receive notifications via email' },
                ].map(({ key, label, desc }) => (
                  <div key={key} className="flex items-center justify-between p-3 rounded-lg border border-border">
                    <div>
                      <p className="text-sm font-medium text-maintext">{label}</p>
                      <p className="text-xs text-subtext">{desc}</p>
                    </div>
                    <button
                      onClick={() => setSettings(prev => ({ ...prev, [key]: !prev[key as keyof typeof prev] }))}
                      className={`relative w-10 h-5 rounded-full transition-colors ${settings[key as keyof typeof settings] ? 'bg-primary-600' : 'bg-gray-200'}`}
                      role="switch"
                      aria-checked={settings[key as keyof typeof settings] as boolean}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${settings[key as keyof typeof settings] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'currency' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-maintext border-b border-border pb-3">Currency & Region</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-maintext mb-1.5">Currency</label>
                  <select value={settings.currency} onChange={e => setSettings(prev => ({ ...prev, currency: e.target.value }))} className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
                    <option value="USD">USD — US Dollar</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="GBP">GBP — British Pound</option>
                    <option value="CAD">CAD — Canadian Dollar</option>
                    <option value="AUD">AUD — Australian Dollar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-maintext mb-1.5">Timezone</label>
                  <select value={settings.timezone} onChange={e => setSettings(prev => ({ ...prev, timezone: e.target.value }))} className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
                    <option value="America/New_York">Eastern Time (ET)</option>
                    <option value="America/Chicago">Central Time (CT)</option>
                    <option value="America/Denver">Mountain Time (MT)</option>
                    <option value="America/Los_Angeles">Pacific Time (PT)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-maintext mb-1.5">Date Format</label>
                  <select value={settings.dateFormat} onChange={e => setSettings(prev => ({ ...prev, dateFormat: e.target.value }))} className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-maintext mb-1.5">Language</label>
                  <select value={settings.language} onChange={e => setSettings(prev => ({ ...prev, language: e.target.value }))} className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100">
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-maintext border-b border-border pb-3">Profile Settings</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Store Name', key: 'storeName' },
                  { label: 'Email Address', key: 'storeEmail' },
                  { label: 'Phone Number', key: 'storePhone' },
                ].map(({ label, key }) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-maintext mb-1.5">{label}</label>
                    <input
                      type="text"
                      value={settings[key as keyof typeof settings] as string}
                      onChange={e => setSettings(prev => ({ ...prev, [key]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
