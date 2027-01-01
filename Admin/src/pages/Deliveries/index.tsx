import { useState, useMemo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { deliveryData } from '../../data/deliveryData';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import Drawer from '../../components/common/Drawer';
import PageHeader from '../../components/layout/PageHeader';
import { usePagination } from '../../hooks/usePagination';
import { useDebounce } from '../../hooks/useDebounce';
import type { Delivery, DeliveryStatus } from '../../types';
import { MapPin, Navigation } from 'lucide-react';

const statusOptions: DeliveryStatus[] = ['On the way', 'Delivered', 'Pending', 'Failed', 'Processing'];

export default function Deliveries() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | ''>('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<Delivery | null>(null);
  const debouncedSearch = useDebounce(search, 250);

  const filtered = useMemo(() => {
    return deliveryData.filter(d => {
      const matchSearch =
        d.trackingId.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        d.customer.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        d.destination.toLowerCase().includes(debouncedSearch.toLowerCase());
      const matchStatus = !statusFilter || d.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [debouncedSearch, statusFilter]);

  const { paginatedData, currentPage, totalPages, nextPage, prevPage, canGoNext, canGoPrev, startIndex, endIndex } = usePagination({ data: filtered, itemsPerPage: 10 });

  return (
    <div>
      <PageHeader title="Deliveries" subtitle="Track all delivery operations" />

      <div className="bg-white rounded-xl border border-border shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search deliveries..." className="w-56" />
            <div className="relative">
              <button onClick={() => setFilterOpen(!filterOpen)} className="flex items-center gap-1.5 px-3 py-2 text-xs border border-border rounded-lg hover:bg-gray-50 text-maintext transition-colors">
                <SlidersHorizontal size={12} /> Status {statusFilter && <span className="w-1.5 h-1.5 bg-primary-600 rounded-full" />}
              </button>
              {filterOpen && (
                <div className="absolute left-0 top-full mt-1 w-36 bg-white rounded-lg shadow-dropdown border border-border z-10">
                  <button onClick={() => { setStatusFilter(''); setFilterOpen(false); }} className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-50 ${!statusFilter ? 'text-primary-600 font-medium' : 'text-maintext'}`}>All</button>
                  {statusOptions.map(s => <button key={s} onClick={() => { setStatusFilter(s); setFilterOpen(false); }} className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-50 ${statusFilter === s ? 'text-primary-600 font-medium' : 'text-maintext'}`}>{s}</button>)}
                </div>
              )}
            </div>
          </div>
          <Pagination currentPage={currentPage} totalPages={totalPages} onNext={nextPage} onPrev={prevPage} canGoNext={canGoNext} canGoPrev={canGoPrev} startIndex={startIndex} endIndex={endIndex} total={filtered.length} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-[#F9FCFA]">
                <th className="text-left px-4 py-3 font-medium text-subtext">Tracking ID</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Customer</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden sm:table-cell">Partner</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Pickup</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden md:table-cell">Destination</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Status</th>
                <th className="text-left px-3 py-3 font-medium text-subtext hidden lg:table-cell">Est. Arrival</th>
                <th className="text-left px-3 py-3 font-medium text-subtext">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-10 text-subtext">No deliveries found</td></tr>
              ) : paginatedData.map(d => (
                <tr key={d.id} className="border-b border-border last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-mono font-medium text-primary-600">{d.trackingId}</td>
                  <td className="px-3 py-3 font-medium text-maintext">{d.customer}</td>
                  <td className="px-3 py-3 text-maintext hidden sm:table-cell">{d.partner}</td>
                  <td className="px-3 py-3 text-maintext hidden md:table-cell">
                    <div className="flex items-center gap-1"><MapPin size={10} className="text-primary-600" />{d.pickup}</div>
                  </td>
                  <td className="px-3 py-3 text-maintext hidden md:table-cell">
                    <div className="flex items-center gap-1"><MapPin size={10} className="text-red-500" />{d.destination}</div>
                  </td>
                  <td className="px-3 py-3"><StatusBadge status={d.status} /></td>
                  <td className="px-3 py-3 text-subtext hidden lg:table-cell">{d.estimatedArrival}</td>
                  <td className="px-3 py-3">
                    <button onClick={() => setSelected(d)} className="text-primary-600 hover:underline font-medium">Track</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border">
          <span className="text-xs text-subtext">Showing {filtered.length > 0 ? startIndex : 0}–{endIndex} of {filtered.length} deliveries</span>
          <Pagination currentPage={currentPage} totalPages={totalPages} onNext={nextPage} onPrev={prevPage} canGoNext={canGoNext} canGoPrev={canGoPrev} />
        </div>
      </div>

      {/* Detail Drawer */}
      <Drawer isOpen={!!selected} onClose={() => setSelected(null)} title="Delivery Details">
        {selected && (
          <div className="space-y-4">
            {/* Map */}
            <div className="relative bg-[#EEF5F0] rounded-lg overflow-hidden" style={{ height: '140px' }}>
              <svg width="100%" height="100%">
                {Array.from({ length: 8 }).map((_, i) => (
                  <line key={`h${i}`} x1="0" y1={`${(i + 1) * 12.5}%`} x2="100%" y2={`${(i + 1) * 12.5}%`} stroke="#D8E8DD" strokeWidth="1" />
                ))}
                {Array.from({ length: 10 }).map((_, i) => (
                  <line key={`v${i}`} x1={`${(i + 1) * 10}%`} y1="0" x2={`${(i + 1) * 10}%`} y2="100%" stroke="#D8E8DD" strokeWidth="1" />
                ))}
                <path d="M 50 110 Q 150 70 300 50 Q 380 40 450 50" stroke="#C5DECE" strokeWidth="6" fill="none" strokeLinecap="round" />
                <path d="M 30 70 Q 180 65 350 60 Q 410 58 450 65" stroke="#167A45" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeDasharray="6 3" />
                <circle cx="30" cy="70" r="6" fill="#167A45" stroke="white" strokeWidth="2" />
                <ellipse cx="450" cy="65" rx="12" ry="14" fill="#EF4444" opacity="0.9" />
                <ellipse cx="450" cy="65" rx="5" ry="5" fill="white" />
              </svg>
              <div className="absolute top-1 left-1/2 -translate-x-1/2 bg-white rounded px-1.5 py-0.5 text-[9px] font-medium text-primary-600 shadow-sm border border-border">LIVE</div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-subtext">Tracking ID</p>
                <p className="text-sm font-semibold text-maintext">{selected.trackingId}</p>
              </div>
              <StatusBadge status={selected.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
              {[
                ['Customer', selected.customer],
                ['Partner', selected.partner],
                ['Order ID', selected.orderId],
                ['Departure Date', selected.departureDate],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-subtext">{label}</p>
                  <p className="text-xs font-medium text-maintext">{value}</p>
                </div>
              ))}
              <div>
                <p className="text-xs text-subtext">Pickup</p>
                <div className="flex items-center gap-1"><MapPin size={10} className="text-primary-600" /><p className="text-xs font-medium text-maintext">{selected.pickup}</p></div>
              </div>
              <div>
                <p className="text-xs text-subtext">Destination</p>
                <div className="flex items-center gap-1"><MapPin size={10} className="text-red-500" /><p className="text-xs font-medium text-maintext">{selected.destination}</p></div>
              </div>
            </div>

            <div className="bg-primary-50 rounded-lg p-3 border border-primary-100">
              <div className="flex items-center gap-1.5 mb-1">
                <Navigation size={12} className="text-primary-600" />
                <p className="text-xs font-medium text-primary-600">Estimated Arrival</p>
              </div>
              <p className="text-sm font-bold text-maintext">{selected.estimatedArrival}</p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
