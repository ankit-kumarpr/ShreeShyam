"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { ADDRESS_TYPES } from "@/constants/commerce";
import { useApi } from "@/hooks/useApi";
import { useForm } from "@/hooks/useForm";
import { checkServiceArea } from "@/services/locationService";
import { saveAddress } from "@/store/addressStore";
import { useAuthStore } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import { toast } from "@/store/uiStore";
import { cn } from "@/utils/format";
import { hasCoordinates } from "@/utils/order";
import { digitsOnly, rules } from "@/utils/validation";
import { Checkbox, Input } from "./Field";
import FormAlert from "./FormAlert";
import PlaceSearch from "./PlaceSearch";

const FIELDS = [
  { name: "fullName", label: "Full Name", max: 80, autoComplete: "name", placeholder: "Enter full name" },
  { name: "phone", label: "Phone Number", max: 10, numeric: true, autoComplete: "tel-national", placeholder: "10-digit mobile" },
  { name: "houseNumber", label: "House / Flat No.", max: 100, placeholder: "e.g. 12B" },
  { name: "street", label: "Building / Street", max: 150, placeholder: "Building or street" },
  { name: "area", label: "Area / Locality", max: 120, placeholder: "Area or locality" },
  { name: "pincode", label: "Pincode", max: 6, numeric: true, autoComplete: "postal-code", placeholder: "6-digit PIN" },
  { name: "city", label: "City", max: 80, autoComplete: "address-level2" },
  { name: "state", label: "State", max: 80, autoComplete: "address-level1" },
  { name: "landmark", label: "Landmark (optional)", max: 120, placeholder: "Nearby landmark", wide: true },
];

const schema = {
  fullName: rules.name,
  phone: rules.phone,
  houseNumber: rules.required("House / flat number"),
  street: rules.required("Building / street"),
  area: rules.required("Area / locality"),
  pincode: rules.pincode,
  city: rules.minLength("City", 2),
  state: rules.minLength("State", 2),
};

const fromPlace = (place) => ({
  ...Object.fromEntries(FIELDS.filter((f) => place.parts?.[f.name]).map((f) => [f.name, String(place.parts[f.name]).slice(0, f.max)])),
  latitude: place.lat,
  longitude: place.lng,
});

function AddressForm({ initial, isFirst, onSaved, onCancel }) {
  const user = useAuthStore((s) => s.user);
  const [start] = useState(() => {
    const browsing = useLocationStore.getState().location;
    const base = initial || { fullName: user?.name, phone: user?.phone, isDefault: isFirst, ...(browsing && fromPlace(browsing)) };
    return {
      ...Object.fromEntries(FIELDS.map((f) => [f.name, base[f.name] || ""])),
      type: base.type || "HOME",
      isDefault: Boolean(base.isDefault),
      latitude: base.latitude ?? null,
      longitude: base.longitude ?? null,
    };
  });
  const { values, field, setValue, setMany, handleSubmit, submitting, formError } = useForm(start, schema);
  const pinned = hasCoordinates(values);
  const [picking, setPicking] = useState(!pinned);
  const [pinLabel, setPinLabel] = useState("");
  const [missingPin, setMissingPin] = useState(false);

  const point = { lat: values.latitude, lng: values.longitude };
  const area = useApi(pinned ? `${point.lat},${point.lng}` : null, () => checkServiceArea(point)).data;
  const outside = area?.enabled && !area.deliverable;

  const submit = handleSubmit(async (v) => {
    if (!pinned) {
      setMissingPin(true);
      setPicking(true);
      return;
    }
    const body = { ...v };
    if (initial?.isDefault) delete body.isDefault;
    const saved = await saveAddress(initial?.id, body);
    toast(initial ? "Address updated" : "Address added");
    onSaved(saved);
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl bg-cream p-4 sm:col-span-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-bold"><MapPin className="size-4 text-primary" aria-hidden /> Delivery location</p>
            <p className="mt-1 text-xs text-muted-strong">
              {pinned ? pinLabel || [values.area, values.city].filter(Boolean).join(", ") || "Location pinned" : "Pin your location so we can check delivery and stock."}
            </p>
          </div>
          {pinned && <button type="button" onClick={() => setPicking((p) => !p)} className="shrink-0 text-sm font-bold text-primary hover:underline">{picking ? "Close" : "Change"}</button>}
        </div>
        {pinned && area && (
          <p className={cn("mt-2 text-xs font-semibold", outside ? "text-red-600" : "text-fresh-700")}>
            {outside ? "Delivery is not available at this location yet." : "We deliver to this location."}
          </p>
        )}
        {missingPin && !pinned && <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Choose your delivery location first.</p>}
        {picking && (
          <div className="mt-3">
            <PlaceSearch onSelect={(place) => { setMany(fromPlace(place)); setPinLabel(place.address || place.area); setPicking(false); setMissingPin(false); }} />
          </div>
        )}
      </div>

      <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label="Address type">
        {Object.entries(ADDRESS_TYPES).map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={values.type === id} onClick={() => setValue("type", id)} className={cn("h-9 rounded-full px-4 text-sm font-semibold", values.type === id ? "bg-primary text-white" : "border border-line hover:bg-sand")}>
            {label}
          </button>
        ))}
      </div>
      {FIELDS.map((f) => (
        <Input key={f.name} label={f.label} maxLength={f.max} placeholder={f.placeholder} autoComplete={f.autoComplete} inputMode={f.numeric ? "numeric" : undefined} className={f.wide ? "sm:col-span-2" : undefined} {...field(f.name, f.numeric ? digitsOnly : undefined)} />
      ))}
      {!initial?.isDefault && !isFirst && <Checkbox label="Set as default address" className="sm:col-span-2" {...field("isDefault")} />}
      <FormAlert message={formError} className="sm:col-span-2" />
      <div className="flex gap-3 sm:col-span-2">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button>
        <Button type="submit" className="flex-1" loading={submitting}>Save Address</Button>
      </div>
    </form>
  );
}

// `editing` is null when closed, {} for a new address, or an existing address.
export default function AddressModal({ editing, isFirst, onClose, onSaved }) {
  return (
    <Modal open={Boolean(editing)} onClose={onClose} title={editing?.id ? "Edit Address" : "Add New Address"}>
      {editing && (
        <AddressForm initial={editing.id ? editing : null} isFirst={isFirst} onCancel={onClose} onSaved={(a) => { onSaved?.(a); onClose(); }} />
      )}
    </Modal>
  );
}
