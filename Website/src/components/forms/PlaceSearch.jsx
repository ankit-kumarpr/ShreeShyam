"use client";

import { useState } from "react";
import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import Button from "@/components/common/Button";
import { useApi } from "@/hooks/useApi";
import { useDebounce } from "@/hooks/useUi";
import { getCurrentPosition, getPlace, getPlaceAt, searchPlaces } from "@/services/locationService";
import { Input } from "./Field";

export const placeRow = "flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-colors";

// Search for a place or use GPS. `onSelect` receives the resolved location and may throw.
export default function PlaceSearch({ onSelect, idle }) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(null);
  const [failure, setFailure] = useState("");
  const term = useDebounce(query.trim(), 400);
  const { data, loading, error } = useApi(term.length >= 3 ? term : null, () => searchPlaces(term));
  const places = data || [];
  const searching = query.trim().length >= 3 && (loading || term !== query.trim());

  const choose = async (id, resolve) => {
    setBusy(id);
    setFailure("");
    try {
      const location = await resolve();
      if (!Number.isFinite(location.lat) || !Number.isFinite(location.lng)) throw new Error("Couldn't find that place on the map.");
      await onSelect(location);
      setQuery("");
    } catch (err) {
      setFailure(err.message);
    } finally {
      setBusy(null);
    }
  };

  const detect = () => choose("gps", async () => {
    const { lat, lng } = await getCurrentPosition();
    return getPlaceAt(lat, lng);
  });

  return (
    <div>
      <Input aria-label="Search area or pincode" placeholder="Search area, city or pincode" maxLength={120} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
      <Button variant="soft" block className="mt-3" onClick={detect} loading={busy === "gps"} disabled={Boolean(busy)}>
        {busy !== "gps" && <LocateFixed className="size-4" aria-hidden />} Use my current location
      </Button>
      {failure && <p role="alert" className="mt-3 text-sm text-red-600">{failure}</p>}

      <ul className="mt-4 space-y-2 empty:hidden" aria-live="polite">
        {!query && idle}
        {searching ? (
          <li className="py-6 text-center text-sm text-muted-strong">Searching…</li>
        ) : error ? (
          <li role="alert" className="py-6 text-center text-sm text-red-600">{error}</li>
        ) : data && !places.length ? (
          <li className="py-6 text-center text-sm text-muted-strong">No places found for “{term}”.</li>
        ) : (
          places.map((p) => (
            <li key={p.placeId}>
              <button type="button" disabled={Boolean(busy)} onClick={() => choose(p.placeId, () => getPlace(p))} className={`${placeRow} border-line bg-white hover:bg-cream disabled:opacity-60`}>
                <MapPin className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="flex-1">
                  <span className="block text-sm font-bold">{p.title}</span>
                  <span className="block text-xs text-muted-strong">{p.subtitle}</span>
                </span>
                {busy === p.placeId && <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden />}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
