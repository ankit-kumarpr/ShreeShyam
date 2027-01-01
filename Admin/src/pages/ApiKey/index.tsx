import { useEffect, useState } from 'react';
import { KeyRound, Save, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import { apiKeyApi, type ApiKeyStatus } from '../../services/apiKeyService';

const inputClass =
  'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-100';

export default function ApiKeyPage() {
  const [status, setStatus] = useState<ApiKeyStatus | null>(null);
  const [key, setKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiKeyApi.get();
      if (!res.success) throw new Error(res.message || 'Could not load API key');
      setStatus(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load API key');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    const value = key.trim();
    if (!value) {
      toast.error('Paste the Google Maps API key');
      return;
    }
    setSaving(true);
    try {
      const res = await apiKeyApi.save(value);
      if (!res.success) throw new Error(res.message || 'Could not save API key');
      setStatus(res.data);
      setKey('');
      toast.success('API key saved. The app will use this key.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save API key');
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const res = await apiKeyApi.test();
      if (!res.success) throw new Error(res.message || 'API key test failed');
      toast.success('API key is working');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'API key test failed');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="API Key"
        subtitle="Google Maps key used for current location and address search"
        actions={
          <button
            onClick={save}
            disabled={saving || loading}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60"
          >
            <Save size={13} /> {saving ? 'Checking...' : 'Save key'}
          </button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-border p-8 text-sm text-subtext">Loading API key...</div>
      ) : (
        <section className="bg-white rounded-xl border border-border shadow-card p-5 max-w-2xl">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound size={16} className="text-primary-600" />
            <h3 className="text-sm font-semibold text-maintext">Google Maps API key</h3>
          </div>
          <p className="text-xs text-subtext mb-4">
            Paste the key from Google Cloud → Keys & Credentials → Show key. The app reads this saved key from the server.
          </p>
          <label className="block text-xs font-medium text-maintext mb-1.5">API key</label>
          <input
            className={inputClass}
            type="password"
            autoComplete="off"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder={status?.googleMapsConfigured ? 'Paste a new key to replace the saved one' : 'AIza...'}
          />
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
            <span className={`px-2 py-1 rounded-md ${status?.googleMapsConfigured ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
              {status?.googleMapsConfigured ? `Saved ${status.googleMapsKeyMasked}` : 'No key saved yet'}
            </span>
            {status?.googleMapsConfigured && (
              <button
                type="button"
                onClick={test}
                disabled={testing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg hover:bg-gray-50 disabled:opacity-60"
              >
                <ShieldCheck size={13} /> {testing ? 'Testing...' : 'Test saved key'}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
