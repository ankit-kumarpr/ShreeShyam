"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, LayoutGrid } from "lucide-react";
import ErrorState from "@/components/common/ErrorState";
import ProductImage from "@/components/product/ProductImage";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { useClickOutside } from "@/hooks/useUi";
import { ROUTES } from "@/routes/paths";
import { cn, pluralize } from "@/utils/format";

function CategoryItems({ onSelect }) {
  const { categories, error, retry, retrying } = useCategories();
  if (error) return <li><ErrorState compact title="Couldn't load categories" message={error} onRetry={retry} retrying={retrying} /></li>;
  if (!categories.length) return <li className="p-3 text-sm text-muted-strong">No categories available.</li>;

  return categories.map((c) => (
    <li key={c.id}>
      <Link href={ROUTES.category(c.slug)} onClick={onSelect} className="flex items-center gap-3 rounded-xl p-2 hover:bg-cream">
        <ProductImage src={c.image} alt="" className="size-11" sizes="48px" cover />
        <span>
          <span className="block text-sm font-bold">{c.name}</span>
          <span className="block text-xs text-muted-strong">
            {c.subcategories.length ? c.subcategories.slice(0, 3).map((s) => s.name).join(", ") : pluralize(c.productCount, "product")}
          </span>
        </span>
      </Link>
    </li>
  ));
}

export default function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-full bg-mint px-4 text-sm font-bold text-primary hover:bg-[#d8f5e3]">
        <LayoutGrid className="size-4" aria-hidden /> All Categories
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul className="absolute top-full left-0 z-50 mt-2 max-h-[70vh] w-72 animate-pop overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-lift">
          <CategoryItems onSelect={close} />
        </ul>
      )}
    </div>
  );
}
