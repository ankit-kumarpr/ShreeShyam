"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { openLocationPicker, useLocationStore } from "@/store/locationStore";
import { cn } from "@/utils/format";

export const locationLabel = (l) => [...new Set([l.area, l.city].filter(Boolean))].join(", ");

export default function LocationSelector({ compact }) {
  const location = useLocationStore((s) => s.location);
  const label = location ? locationLabel(location) : "Select location";

  return (
    <button type="button" onClick={openLocationPicker} aria-label={location ? `Delivery location: ${label}. Change` : "Select delivery location"} className={cn("flex min-w-0 items-center gap-2 rounded-xl text-left text-white transition-colors hover:bg-white/10", compact ? "px-1 py-1 text-[13px]" : "max-w-52 px-3 py-1.5")}>
      <MapPin className={cn("shrink-0 text-lime-300", compact ? "size-4" : "size-5")} aria-hidden />
      {compact ? (
        <span className="truncate"><span className="text-white/70">Deliver to </span><strong>{label}</strong></span>
      ) : (
        <span className="min-w-0 leading-tight">
          <span className="block text-[11px] text-white/70">Deliver to</span>
          <span className="block truncate text-sm font-bold">{location ? location.area : label}</span>
        </span>
      )}
      <ChevronDown className="size-4 shrink-0 opacity-80" aria-hidden />
    </button>
  );
}
