"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Search, X } from "lucide-react";
import ProductImage from "@/components/product/ProductImage";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { useProductList } from "@/hooks/useProducts";
import { useClickOutside, useDebounce } from "@/hooks/useUi";
import { ROUTES } from "@/routes/paths";
import { useSessionStore } from "@/store/sessionStore";
import { searchSuggestions } from "@/utils/catalog";
import { formatPrice, pluralize } from "@/utils/format";
import { getVariant } from "@/utils/pricing";

export default function SearchBar() {
  const router = useRouter();
  const ref = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(query.trim(), 300);
  const { categories } = useCategories();
  const recent = useSessionStore((s) => s.recentSearches);
  const addSearch = useSessionStore((s) => s.addSearch);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);

  const active = open && debounced.length >= 2;
  const { products: results, total, loading, error } = useProductList(active ? { search: debounced, limit: 5 } : null);

  const go = (q) => {
    const term = q.trim();
    if (term) addSearch(term);
    setQuery(term);
    setOpen(false);
    ref.current?.querySelector("input")?.blur();
    router.push(term ? ROUTES.searchFor(term) : ROUTES.search);
  };

  const chips = recent.length ? recent : searchSuggestions(categories);

  return (
    <div ref={ref} className="relative w-full">
      <form role="search" onSubmit={(e) => { e.preventDefault(); go(query); }} className="relative">
        <input type="search" maxLength={100} value={query} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Search for products..." aria-label="Search for products" enterKeyHint="search" className="h-11 w-full rounded-full bg-white pr-20 pl-5 text-base text-ink placeholder:text-muted focus:ring-4 focus:ring-lime-300/40 focus:outline-none lg:h-12 lg:text-sm" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute inset-y-0 right-11 my-auto grid size-8 place-items-center rounded-full text-muted hover:bg-sand">
            <X className="size-4" />
          </button>
        )}
        <button type="submit" aria-label="Search" className="absolute inset-y-0 right-1.5 my-auto grid size-8 place-items-center rounded-full bg-primary text-white hover:bg-primary-600 lg:size-9">
          <Search className="size-4" />
        </button>
      </form>

      {open && (active || chips.length > 0) && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 animate-pop overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-lift">
          {active ? (
            error ? (
              <p role="alert" className="p-5 text-center text-sm text-red-600">{error}</p>
            ) : loading && !results.length ? (
              <p className="p-5 text-center text-sm text-muted-strong">Searching…</p>
            ) : results.length ? (
              <>
                <ul className="p-2">
                  {results.map((p) => (
                    <li key={p.id}>
                      <Link href={ROUTES.product(p)} onClick={close} className="flex items-center gap-3 rounded-xl p-2 hover:bg-cream">
                        <ProductImage src={p.image} alt="" className="size-11" sizes="48px" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{p.name}</span>
                          <span className="block text-xs text-muted-strong">{getVariant(p).label}</span>
                        </span>
                        <span className="text-sm font-bold">{formatPrice(getVariant(p).price)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => go(query)} className="flex w-full items-center justify-center gap-2 border-t border-line bg-mint py-3 text-sm font-bold text-primary">
                  View {total > 1 ? `all ${pluralize(total, "result")}` : "result"} <ArrowRight className="size-4" aria-hidden />
                </button>
              </>
            ) : (
              <p className="p-5 text-center text-sm text-muted-strong">No products found for “{debounced}”.</p>
            )
          ) : (
            <div className="p-4">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-strong uppercase">
                {recent.length > 0 && <Clock className="size-3.5" aria-hidden />}
                {recent.length ? "Recent searches" : "Try searching for"}
              </p>
              <div className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <button key={c} type="button" onClick={() => go(c)} className="rounded-full bg-sand px-3.5 py-1.5 text-sm font-medium hover:bg-mint hover:text-primary">{c}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
