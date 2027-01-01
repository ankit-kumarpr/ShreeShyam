"use client";

import { Check, MapPin } from "lucide-react";
import Modal from "@/components/common/Modal";
import PlaceSearch, { placeRow } from "@/components/forms/PlaceSearch";
import { checkServiceArea } from "@/services/locationService";
import { useLocationStore } from "@/store/locationStore";
import { toast } from "@/store/uiStore";
import { locationLabel } from "./LocationSelector";

function PickerBody() {
  const current = useLocationStore((s) => s.location);
  const setLocation = useLocationStore((s) => s.setLocation);

  const choose = async (location) => {
    const area = await checkServiceArea(location).catch(() => null);
    setLocation(location);
    if (area?.enabled && !area.deliverable) toast(`Sorry, we don't deliver to ${locationLabel(location)} yet`, { type: "error" });
    else toast(`Delivering to ${locationLabel(location)}`);
  };

  return (
    <PlaceSearch
      onSelect={choose}
      idle={current ? (
        <li className={`${placeRow} border-primary bg-mint`}>
          <MapPin className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-bold">{locationLabel(current)}</span>
            {current.address && <span className="block text-xs text-muted-strong">{current.address}</span>}
          </span>
          <Check className="size-5 shrink-0 text-primary" aria-hidden />
        </li>
      ) : (
        <li className="py-3 text-center text-sm text-muted-strong">Choose where to deliver so we can show what&apos;s in stock near you.</li>
      )}
    />
  );
}

// Mounted once; any "Set location" button on the site opens it.
export default function LocationPicker() {
  const open = useLocationStore((s) => s.pickerOpen);
  const close = useLocationStore((s) => s.closePicker);
  return (
    <Modal open={open} onClose={close} title="Choose delivery location">
      <PickerBody />
    </Modal>
  );
}
