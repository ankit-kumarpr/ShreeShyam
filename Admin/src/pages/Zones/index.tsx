import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import MapCanvas from '../../components/warehouse/MapCanvas';
import { useDebounce } from '../../hooks/useDebounce';
import { getAreaPlace, searchArea, warehouseApi, type DeliveryZone, type PlaceSuggestion, type Warehouse, type ZonePoint } from '../../services/warehouseService';

const LIMIT = 10;
const DEFAULT_CENTER = { lat: 26.9124, lng: 75.7873 };
const inputClass = 'w-full h-10 px-3 text-sm border border-gray-400 bg-gray-50 text-maintext rounded-lg focus:outline-none focus:border-primary-500 focus:bg-white';
const labelClass = 'block text-xs font-medium text-maintext mb-1.5';

export default function ZonesPage() {
  const [params] = useSearchParams();
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState(params.get('warehouse') || '');
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [warehouseId, setWarehouseId] = useState(params.get('warehouse') || '');
  const [zoneStatus, setZoneStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [polygon, setPolygon] = useState<ZonePoint[]>([]);
  const [saving, setSaving] = useState(false);
  const [areaQuery, setAreaQuery] = useState('');
  const [areaResults, setAreaResults] = useState<PlaceSuggestion[]>([]);
  const [areaCenter, setAreaCenter] = useState<ZonePoint | null>(null);
  const [areaLabel, setAreaLabel] = useState('');
  const debouncedArea = useDebounce(areaQuery, 350);
  const debouncedSearch = useDebounce(search, 350);
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [zoneRes, warehouseRes] = await Promise.all([
        warehouseApi.zones({
          search: debouncedSearch || undefined,
          status: status || undefined,
          warehouse: warehouseFilter || undefined,
          page,
          limit: LIMIT,
        }),
        warehouseApi.list({ page: 1, limit: 100 }),
      ]);
      if (!zoneRes.success) throw new Error(zoneRes.message);
      setZones(zoneRes.data);
      setTotal(zoneRes.pagination.total);
      if (warehouseRes.success) setWarehouses(warehouseRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load zones');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, warehouseFilter, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debouncedSearch, status, warehouseFilter]);
  useEffect(() => {
    const text = debouncedArea.trim();
    if (text.length < 2) {
      setAreaResults([]);
      return;
    }
    searchArea(text)
      .then(res => setAreaResults(res.success ? res.data : []))
      .catch(() => setAreaResults([]));
  }, [debouncedArea]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setWarehouseId(warehouseFilter || '');
    setZoneStatus('ACTIVE');
    setPolygon([]);
    setAreaQuery('');
    setAreaResults([]);
    setAreaCenter(null);
    setAreaLabel('');
    setFormOpen(true);
  };

  const chooseArea = async (item: PlaceSuggestion) => {
    try {
      const res = await getAreaPlace(item.placeId);
      if (!res.success) throw new Error(res.message || 'Could not open this area');
      setAreaCenter({ lat: res.data.latitude, lng: res.data.longitude });
      setAreaLabel(res.data.formattedAddress || item.title);
      setAreaResults([]);
      setAreaQuery(item.title);
      if (!name.trim()) setName(item.title);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open this area');
    }
  };

  const saveZone = async () => {
    if (!warehouseId) return toast.error('Select a warehouse');
    if (name.trim().length < 2) return toast.error('Enter a zone name');
    if (polygon.length < 3) return toast.error('Click the map and mark at least 3 points');
    setSaving(true);
    try {
      const payload = { warehouse: warehouseId, name: name.trim(), polygon, status: zoneStatus };
      const res = editingId ? await warehouseApi.updateZone(editingId, payload) : await warehouseApi.createZone(payload);
      if (!res.success) throw new Error(res.message || 'Could not save zone');
      toast.success(editingId ? 'Zone updated' : 'Zone created');
      setFormOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save zone');
    } finally {
      setSaving(false);
    }
  };

  const selectedWarehouse = warehouses.find(item => item.id === warehouseId);
  const mapCenter = areaCenter
    || (selectedWarehouse ? { lat: selectedWarehouse.latitude, lng: selectedWarehouse.longitude } : DEFAULT_CENTER);

  return (
    <div>
      <PageHeader
        title="Zones"
        subtitle="Draw the delivery area of a warehouse on the map. One warehouse can have many zones."
        actions={
          <button onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg hover:bg-primary-700">
            <Plus size={13} /> Add zone
          </button>
        }
      />

      {formOpen && (
        <section className="bg-white rounded-xl border border-border shadow-card p-5 mb-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-maintext">{editingId ? 'Edit zone' : 'New zone'}</h3>
            <button onClick={() => setFormOpen(false)} className="text-xs text-subtext hover:text-maintext">Close</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Warehouse</label>
              <select className={inputClass} value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Zone name</label>
              <input className={inputClass} value={name} onChange={e => setName(e.target.value)} placeholder="Kalwar" />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select className={inputClass} value={zoneStatus} onChange={e => setZoneStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
          <div className="relative z-[3000]">
            <label className={labelClass}>Search area first</label>
            <input
              className={inputClass}
              value={areaQuery}
              onChange={e => setAreaQuery(e.target.value)}
              placeholder="Village, town or landmark, e.g. Kalwar"
            />
            {areaResults.length > 0 && (
              <div className="absolute z-[3000] mt-1 w-full bg-white border border-gray-400 rounded-lg shadow-card max-h-48 overflow-auto">
                {areaResults.map(item => (
                  <button key={item.placeId} type="button" onClick={() => chooseArea(item)} className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b border-border last:border-0">
                    <span className="block text-xs font-medium text-maintext">{item.title}</span>
                    <span className="block text-[11px] text-subtext">{item.subtitle}</span>
                  </button>
                ))}
              </div>
            )}
            {areaLabel && <p className="text-[11px] text-subtext mt-1">Red pin is on: {areaLabel}</p>}
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className={labelClass + ' mb-0'}>Click around the red pin to draw the polygon</label>
              <div className="flex gap-2">
                <button type="button" className="px-3 py-1.5 text-xs border border-gray-400 rounded-lg" onClick={() => setPolygon(points => points.slice(0, -1))}>Undo last point</button>
                <button type="button" className="px-3 py-1.5 text-xs border border-gray-400 rounded-lg" onClick={() => setPolygon([])}>Clear map</button>
              </div>
            </div>
            <MapCanvas
              center={mapCenter}
              pin={selectedWarehouse ? { lat: selectedWarehouse.latitude, lng: selectedWarehouse.longitude } : null}
              searchPin={areaCenter}
              mode="polygon"
              polygon={polygon}
              polygons={zones.filter(zone => zone.id !== editingId).map(zone => ({ id: zone.id, points: zone.polygon }))}
              onPolygon={setPolygon}
              tall
              zoom={areaCenter ? 15 : 13}
            />
            <p className="text-[11px] text-subtext mt-2">Search the area. A red pin drops there. Then click around that pin to mark the zone boundary. 3 or more clicks make the polygon. Green pin is the warehouse. Points marked: {polygon.length}</p>
          </div>
          <button onClick={saveZone} disabled={saving} className="px-4 py-2 text-xs font-semibold bg-primary-600 text-white rounded-lg disabled:opacity-60">
            {saving ? 'Saving...' : editingId ? 'Update zone' : 'Save zone'}
          </button>
        </section>
      )}

      <section className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-wrap gap-2 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search zone name" className="w-full sm:w-56" />
          <select value={warehouseFilter} onChange={e => setWarehouseFilter(e.target.value)} className="h-9 px-3 text-xs border border-gray-400 bg-white rounded-lg">
            <option value="">All warehouses</option>
            {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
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
                <th className="text-left px-4 py-3">Zone</th>
                <th className="text-left px-4 py-3">Warehouse</th>
                <th className="text-left px-4 py-3">Map points</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={5}>Loading zones...</td></tr>
              ) : zones.length === 0 ? (
                <tr><td className="px-4 py-8 text-subtext" colSpan={5}>No zone yet. Add a zone and draw its boundary on the map.</td></tr>
              ) : zones.map(zone => (
                <tr key={zone.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium text-maintext">{zone.name}</td>
                  <td className="px-4 py-3">{zone.warehouse?.name || '—'}</td>
                  <td className="px-4 py-3">{zone.polygon.length}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${zone.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{zone.status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button className="p-1.5 rounded hover:bg-gray-50" onClick={() => { setEditingId(zone.id); setName(zone.name); setWarehouseId(zone.warehouse?.id || ''); setZoneStatus(zone.status); setPolygon(zone.polygon); setAreaCenter(zone.polygon[0] || null); setAreaLabel(zone.name); setFormOpen(true); }} aria-label="Edit zone">
                      <Pencil size={14} />
                    </button>
                    <button className="p-1.5 rounded text-red-600 hover:bg-red-50" onClick={async () => { const res = await warehouseApi.removeZone(zone.id); if (!res.success) toast.error(res.message); else { toast.success('Zone deleted'); load(); } }} aria-label="Delete zone">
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
