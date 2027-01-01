import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ZonePoint } from '../../services/warehouseService';

interface MapCanvasProps {
  center: ZonePoint;
  pin?: ZonePoint | null;
  searchPin?: ZonePoint | null;
  polygon?: ZonePoint[];
  polygons?: { id: string; points: ZonePoint[] }[];
  mode: 'pin' | 'polygon';
  onPin?: (point: ZonePoint) => void;
  onPolygon?: (points: ZonePoint[]) => void;
  tall?: boolean;
  zoom?: number;
}

const pinIcon = (color: string) => L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;background:${color};border:3px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 18],
});

export default function MapCanvas({ center, pin, searchPin, polygon = [], polygons = [], mode, onPin, onPolygon, tall, zoom = 13 }: MapCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const polygonRef = useRef(polygon);
  const pinHandler = useRef(onPin);
  const polygonHandler = useRef(onPolygon);
  const modeRef = useRef(mode);
  polygonRef.current = polygon;
  pinHandler.current = onPin;
  polygonHandler.current = onPolygon;
  modeRef.current = mode;

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const map = L.map(hostRef.current).setView([center.lat, center.lng], zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => {
      const point = { lat: event.latlng.lat, lng: event.latlng.lng };
      if (modeRef.current === 'pin') pinHandler.current?.(point);
      else polygonHandler.current?.([...polygonRef.current, point]);
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [center.lat, center.lng]);

  useEffect(() => {
    mapRef.current?.setView([center.lat, center.lng], zoom);
  }, [center.lat, center.lng, zoom]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    polygons.forEach((item) => {
      if (item.points.length >= 3) L.polygon(item.points.map((point) => [point.lat, point.lng]), { color: '#64748b', weight: 1 }).addTo(layer);
    });
    if (pin) L.marker([pin.lat, pin.lng], { icon: pinIcon('#159447'), title: 'Warehouse' }).addTo(layer);
    if (searchPin) L.marker([searchPin.lat, searchPin.lng], { icon: pinIcon('#dc2626'), title: 'Searched area' }).addTo(layer);
    if (polygon.length) {
      L.polyline(polygon.map((point) => [point.lat, point.lng]), { color: '#159447' }).addTo(layer);
      polygon.forEach((point) => L.circleMarker([point.lat, point.lng], { radius: 4, color: '#159447' }).addTo(layer));
      if (polygon.length >= 3) L.polygon(polygon.map((point) => [point.lat, point.lng]), { color: '#159447', weight: 2 }).addTo(layer);
    }
  }, [pin, searchPin, polygon, polygons]);

  return <div ref={hostRef} className={`${tall ? 'h-[420px]' : 'h-72'} relative z-0 w-full rounded-lg border border-gray-400 overflow-hidden`} />;
}
