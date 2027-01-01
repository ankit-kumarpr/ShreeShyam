import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPinned, Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import MapCanvas from '../../components/warehouse/MapCanvas';
import { useDebounce } from '../../hooks/useDebounce';
import { geocodeArea, getAreaPlace, reverseArea, searchArea, warehouseApi, type PlaceSuggestion, type Warehouse } from '../../services/warehouseService';

const LIMIT = 10;
const DEFAULT_CENTER = { lat: 26.9124, lng: 75.7873 };
const inputClass = 'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';
const emptyForm = {
  name: '',
  code: '',
  phone: '',
  address: '',
  latitude: DEFAULT_CENTER.lat,
  longitude: DEFAULT_CENTER.lng,
  status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
};

export default function WarehousesPage() {
  const [items, setItems] = useState<Warehouse[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [addressResults, setAddressResults] = useState<PlaceSuggestion[]>([]);
  const [addressPicked, setAddressPicked] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [pinReady, setPinReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapZoom, setMapZoom] = useState(13);
  const debouncedSearch = useDebounce(search, 350);
  const debouncedAddress = useDebounce(form.address, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await warehouseApi.list({ search: debouncedSearch || undefined, status: status || undefined, page, limit: LIMIT });
      if (!res.success) throw new Error(res.message);
      setItems(res.data);
      setTotal(res.pagination.total);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load warehouses');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, status]);
  useEffect(() => {
    if (!formOpen || addressPicked) {
      setAddressResults([]);
      return;
    }
    const text = debouncedAddress.trim();
    if (text.length < 2) {
      setAddressResults([]);
      return;
    }
    searchArea(text)
      .then(res => {
        if (!res.success) {
          setAddressResults([]);
          setAddressError(res.message || 'Could not search this address');
          return;
        }
        setAddressResults(res.data);
        setAddressError(res.data.length ? '' : 'No matching place found. Check the spelling and city name.');
      })
      .catch(() => {
        setAddressResults([]);
        setAddressError('Could not search this address');
      });
  }, [debouncedAddress, formOpen, addressPicked]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setAddressResults([]);
    setAddressPicked(false);
    setAddressError('');
    setPinReady(false);
    setMapZoom(13);
    setFormOpen(true);
  };

  const applyPlace = (place: { latitude: number; longitude: number; formattedAddress?: string }, fallback = '') => {
    setAddressPicked(true);
    setAddressResults([]);
    setAddressError('');
    setPinReady(true);
    setMapZoom(16);
    setForm(prev => ({
      ...prev,
      address: place.formattedAddress || fallback || prev.address,
      latitude: place.latitude,
      longitude: place.longitude,
    }));
  };

  const chooseAddress = async (item: PlaceSuggestion) => {
    try {
      const res = await getAreaPlace(item.placeId);
      if (!res.success || !Number.isFinite(res.data.latitude) || !Number.isFinite(res.data.longitude)) {
        throw new Error(res.message || 'Could not find this address on the map');
      }
      applyPlace(res.data, item.title);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not find this address on the map');
    }
  };

  const showAddressOnMap = async () => {
    const text = form.address.trim();
    if (text.length < 2) return toast.error('Type the warehouse address');
    setLocating(true);
    try {
      const res = await geocodeArea(text);
      if (!res.success || !Number.isFinite(res.data?.latitude) || !Number.isFinite(res.data?.longitude)) {
        throw new Error(res.message || 'Could not find this address on the map');
      }
      applyPlace(res.data, text);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not find this address on the map');
    } finally {
      setLocating(false);
    }
  };

  const placePin = async (point: { lat: number; lng: number }) => {
    setPinReady(true);
    setForm(prev => ({ ...prev, latitude: point.lat, longitude: point.lng }));
    setMapZoom(16);
    try {
      const res = await reverseArea(point.lat, point.lng);
      if (res.success && res.data.formattedAddress) {
        setAddressPicked(true);
        setAddressResults([]);
        setForm(prev => ({ ...prev, latitude: point.lat, longitude: point.lng, address: res.data.formattedAddress }));
      }
    } catch {
      toast.error('Pin placed, but address could not be read');
    }
  };

  const saveWarehouse = async () => {
    if (!pinReady) return toast.error('Show the address on the map before saving');
    setSaving(true);
    try {
      const payload = { ...form, code: form.code.trim().toUpperCase() };
      const res = editingId ? await warehouseApi.update(editingId, payload) : await warehouseApi.create(payload);
      if (!res.success) throw new Error(res.message || 'Could not save warehouse');
      toast.success(editingId ? 'Warehouse updated' : 'Warehouse created');
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save warehouse');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Warehouses"
        subtitle="Each warehouse keeps its own stock. Delivery area is set on the Zones page."
        actions={
          <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700">
            <Plus size={13} /> Add warehouse
          </button>
        }
      />

      {formOpen && (
        <section className="bg-white rounded-xl border border-border shadow-card p-5 mb-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-maintext">{editingId ? 'Edit warehouse' : 'New warehouse'}</h3>
            <button onClick={() => setFormOpen(false)} className="text-xs text-subtext hover:text-maintext">Close</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            <div>
              <label className={labelClass}>Warehouse name</label>
              <input className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Chomu Warehouse" />
            </div>
            <div>
              <label className={labelClass}>Code</label>
              <input className={inputClass} value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="CHOMU" />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input className={inputClass} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Optional" />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select className={inputClass} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div className="md:col-span-2 xl:col-span-4 relative z-[3000]">
              <label className={labelClass}>Address</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  value={form.address}
                  onChange={e => { setAddressPicked(false); setPinReady(false); setAddressError(''); setForm({ ...form, address: e.target.value }); }}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      showAddressOnMap();
                    }
                  }}
                  placeholder="Type address with city, e.g. Bangali Kothi Chowk Dehradun"
                />
                <button type="button" onClick={showAddressOnMap} disabled={locating} className="h-10 px-3 text-xs font-semibold bg-primary-600 text-white rounded-lg disabled:opacity-60 whitespace-nowrap">
                  {locating ? 'Finding...' : 'Show on map'}
                </button>
              </div>
              {addressResults.length > 0 && (
                <div className="absolute z-[3000] mt-1 w-full bg-white border border-gray-400 rounded-lg shadow-card max-h-48 overflow-auto">
                  {addressResults.map(item => (
                    <button key={item.placeId} type="button" onMouseDown={e => e.preventDefault()} onClick={() => chooseAddress(item)} className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b border-border last:border-0">
                      <span className="block text-xs font-medium text-maintext">{item.title}</span>
                      <span className="block text-[11px] text-subtext">{item.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}
              {addressError && <p className="text-[11px] text-red-600 mt-1">{addressError}</p>}
            </div>
          </div>
          <div>
            <label className={labelClass}>Warehouse location</label>
            <MapCanvas
              center={{ lat: form.latitude, lng: form.longitude }}
              pin={pinReady ? { lat: form.latitude, lng: form.longitude } : null}
              mode="pin"
              zoom={mapZoom}
              onPin={placePin}
            />
            <p className="text-[11px] text-subtext mt-2">{pinReady ? 'Green pin is the warehouse location. Click the map to move it.' : 'Type the address, then click Show on map or choose a result. The green pin will drop on that place.'}</p>
          </div>
          <button onClick={saveWarehouse} disabled={saving} className="px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg disabled:opacity-60">
            {saving ? 'Saving...' : editingId ? 'Update warehouse' : 'Save warehouse'}
          </button>
        </section>
      )}

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, code or address" className="w-full sm:w-64" />
          <select value={status} onChange={e => setStatus(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 text-subtext">
              <tr>
                <th className="text-left px-4 py-3">Warehouse</th>
                <th className="text-left px-4 py-3">Code</th>
                <th className="text-left px-4 py-3">Address</th>
                <th className="text-left px-4 py-3">Zones</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={6}>Loading warehouses...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={6}>No warehouse yet. Add a warehouse, then draw its zones.</td></tr>
              ) : items.map(item => (
                <tr key={item.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-maintext">{item.name}</td>
                  <td className="px-4 py-3">{item.code}</td>
                  <td className="px-4 py-3 text-subtext">{item.address || '—'}</td>
                  <td className="px-4 py-3">
                    <Link to={`/dashboard/zones?warehouse=${item.id}`} className="inline-flex items-center gap-1 text-primary-700 hover:underline">
                      <MapPinned size={13} /> {item.zoneCount} zones
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${item.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{item.status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button className="p-1.5 rounded hover:bg-gray-50" onClick={() => { setEditingId(item.id); setForm({ name: item.name, code: item.code, phone: item.phone, address: item.address, latitude: item.latitude, longitude: item.longitude, status: item.status }); setAddressPicked(true); setAddressResults([]); setAddressError(''); setPinReady(true); setMapZoom(16); setFormOpen(true); }} aria-label="Edit warehouse">
                      <Pencil size={14} />
                    </button>
                    <button className="p-1.5 rounded text-red-600 hover:bg-red-50" onClick={async () => { const res = await warehouseApi.remove(item.id); if (!res.success) toast.error(res.message); else { toast.success('Warehouse deleted'); load(); } }} aria-label="Delete warehouse">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-3 flex justify-end">
          <Pagination currentPage={page} totalPages={totalPages} onPrev={() => setPage(p => Math.max(1, p - 1))} onNext={() => setPage(p => Math.min(totalPages, p + 1))} canGoPrev={page > 1} canGoNext={page < totalPages} total={total} startIndex={total ? (page - 1) * LIMIT + 1 : 0} endIndex={Math.min(page * LIMIT, total)} />
        </div>
      </section>
    </div>
  );
}
