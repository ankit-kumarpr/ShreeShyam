"use client";

import { useId } from "react";
import { RotateCcw } from "lucide-react";
import ErrorState from "@/components/common/ErrorState";
import { Switch } from "@/components/forms/Field";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { SALE_MIN_DISCOUNT } from "@/constants/commerce";
import { defaultFilters } from "@/utils/catalog";
import { cn, formatPrice } from "@/utils/format";

function Group({ title, children }) {
  return (
    <fieldset className="border-t border-line pt-5 first:border-0 first:pt-0">
      <legend className="mb-3 text-sm font-extrabold">{title}</legend>
      {children}
    </fieldset>
  );
}

function CategoryOptions({ selected, onSelect }) {
  const name = useId();
  const { categories, error, retry, retrying } = useCategories();
  if (error) return <ErrorState compact className="p-0!" title="Couldn't load categories" message={error} onRetry={retry} retrying={retrying} />;

  return [{ id: "", name: "All Products" }, ...categories].map((c) => (
    <label key={c.id} className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg py-1.5 text-sm", selected === c.id ? "font-bold text-primary" : "text-ink/80")}>
      <input type="radio" name={name} checked={selected === c.id} onChange={() => onSelect(c.id)} className="size-4" />
      {c.name}
    </label>
  ));
}

export default function Filters({ value, onChange, lockedCategory = "", max }) {
  const { byId } = useCategories();
  const subcategories = byId.get(value.category)?.subcategories || [];
  const set = (patch) => onChange({ ...value, ...patch });
  const active = value.category !== lockedCategory || value.subcategory || value.maxPrice || value.inStock || value.onSale;

  return (
    <div className="space-y-5">
      {!lockedCategory && (
        <Group title="Categories">
          <CategoryOptions selected={value.category} onSelect={(category) => set({ category, subcategory: "" })} />
        </Group>
      )}
      {subcategories.length > 0 && (
        <Group title="Subcategories">
          <div className="flex flex-wrap gap-2">
            {[{ id: "", name: "All" }, ...subcategories].map((s) => (
              <button key={s.id} type="button" aria-pressed={value.subcategory === s.id} onClick={() => set({ subcategory: s.id })} className={cn("rounded-full px-3 py-1.5 text-xs font-bold", value.subcategory === s.id ? "bg-primary text-white" : "bg-sand hover:bg-mint")}>
                {s.name}
              </button>
            ))}
          </div>
        </Group>
      )}
      <Group title="Price">
        <label className="block text-xs text-muted-strong">
          Up to <span className="font-bold text-ink">{formatPrice(value.maxPrice || max)}</span>
          <input type="range" min={10} max={max} step={10} value={value.maxPrice || max} onChange={(e) => { const n = Number(e.target.value); set({ maxPrice: n >= max ? null : n }); }} className="mt-2 w-full" />
        </label>
      </Group>
      <Group title="Availability">
        <Switch label="In stock only" checked={value.inStock} onChange={(e) => set({ inStock: e.target.checked })} />
        <Switch label={`${SALE_MIN_DISCOUNT}% off or more`} checked={value.onSale} onChange={(e) => set({ onSale: e.target.checked })} />
      </Group>
      {active && (
        <button type="button" onClick={() => onChange(defaultFilters(lockedCategory))} className="flex items-center gap-2 text-sm font-bold text-primary hover:underline">
          <RotateCcw className="size-4" aria-hidden /> Clear filters
        </button>
      )}
    </div>
  );
}
