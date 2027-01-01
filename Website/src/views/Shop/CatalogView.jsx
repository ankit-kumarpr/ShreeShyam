"use client";

import { useState } from "react";
import { MapPin, PackageSearch, SlidersHorizontal } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import Modal from "@/components/common/Modal";
import PageHeader from "@/components/common/PageHeader";
import Pagination from "@/components/common/Pagination";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import ProductGrid from "@/components/product/ProductGrid";
import { Select } from "@/components/forms/Field";
import { SORT_OPTIONS } from "@/constants/commerce";
import { useProductList } from "@/hooks/useProducts";
import { useDebounce } from "@/hooks/useUi";
import { ROUTES } from "@/routes/paths";
import { openLocationPicker, useLocationStore } from "@/store/locationStore";
import { defaultFilters, normalizeSort, toProductQuery } from "@/utils/catalog";
import { cn, pluralize } from "@/utils/format";
import Filters from "./Filters";

export default function CatalogView({ initial, maxPrice, banner, crumbs, title, subtitle, initialSort, initialQuery = "", lockedCategory = "" }) {
  const [filters, setFilters] = useState(() => defaultFilters(lockedCategory));
  const [sort, setSort] = useState(() => normalizeSort(initialSort));
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const hasLocation = useLocationStore((s) => Boolean(s.location));

  // Dragging the slider shouldn't fire a request per step.
  const maxFilter = useDebounce(filters.maxPrice, 300);
  const query = toProductQuery({ filters: { ...filters, maxPrice: maxFilter }, sort, page, search: initialQuery });
  const { products, total, pages, loading, error, retry } = useProductList(query, initial);

  const changeFilters = (next) => { setFilters(next); setPage(1); };
  const reset = () => changeFilters(defaultFilters(lockedCategory));
  const changePage = (n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const filterProps = { value: filters, onChange: changeFilters, lockedCategory, max: maxPrice };
  const needsLocation = filters.inStock && !hasLocation;

  return (
    <>
      {banner}
      <div className="container-x py-6 sm:py-8">
        <PageHeader crumbs={crumbs} title={title} count={total} subtitle={subtitle} />
        <div className="grid items-start gap-6 lg:grid-cols-[260px_1fr] lg:gap-8">
          <aside className="card sticky top-28 hidden p-5 lg:block" aria-label="Filters">
            <h2 className="mb-5 text-base">Filters</h2>
            <Filters {...filterProps} />
          </aside>
          <div>
            <div className="mb-4 flex items-center gap-3">
              <Button variant="outline" className="lg:hidden" onClick={() => setOpen(true)}>
                <SlidersHorizontal className="size-4" aria-hidden /> Filters
              </Button>
              <p className="hidden text-sm text-muted-strong sm:block" aria-live="polite">Showing {pluralize(products.length, "product")} of {total}</p>
              <Select aria-label="Sort products" className="ml-auto w-44" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} options={SORT_OPTIONS} />
            </div>
            {error ? (
              <ErrorState title="Couldn't load products" message={error} onRetry={retry} />
            ) : products.length ? (
              <div aria-busy={loading} className={cn("transition-opacity", loading && "pointer-events-none opacity-50")}>
                <ProductGrid products={products} eagerCount={4} />
                <Pagination page={page} total={pages} onChange={changePage} />
              </div>
            ) : loading ? (
              <ProductGridSkeleton />
            ) : needsLocation ? (
              <EmptyState icon={MapPin} title="Set your delivery location" text="Stock depends on where you are. Choose a location to see what's available.">
                <Button onClick={openLocationPicker}>Set Location</Button>
                <Button variant="outline" onClick={reset}>Clear Filters</Button>
              </EmptyState>
            ) : (
              <EmptyState icon={PackageSearch} title="No products found" text="Try changing or clearing the filters to see more items.">
                <Button onClick={reset}>Clear Filters</Button>
                {lockedCategory && <Button href={ROUTES.shop} variant="outline">View All Products</Button>}
              </EmptyState>
            )}
          </div>
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Filters" variant="bottom" footer={<Button block onClick={() => setOpen(false)}>Show {pluralize(total, "Product")}</Button>}>
        <Filters {...filterProps} />
      </Modal>
    </>
  );
}
