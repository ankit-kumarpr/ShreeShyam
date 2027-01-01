"use client";

import { useState } from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/common/PageHeader";
import Pagination from "@/components/common/Pagination";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import { Select } from "@/components/forms/Field";
import ProductGrid from "@/components/product/ProductGrid";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { SORT_OPTIONS } from "@/constants/commerce";
import { useProductList } from "@/hooks/useProducts";
import { ROUTES } from "@/routes/paths";
import { useSessionStore } from "@/store/sessionStore";
import { searchSuggestions, toProductQuery } from "@/utils/catalog";
import { cn } from "@/utils/format";

export default function SearchPage({ query, initial }) {
  const [sort, setSort] = useState("recommended");
  const [page, setPage] = useState(1);
  const recent = useSessionStore((s) => s.recentSearches);
  const { categories } = useCategories();
  const { products, total, pages, loading, error, retry } = useProductList(query ? toProductQuery({ search: query, sort, page }) : null, initial);

  return (
    <div className="container-x py-6 sm:py-8">
      <PageHeader
        title={query ? `Results for “${query}”` : "Search"}
        count={query && !error ? total : undefined}
        subtitle={query ? undefined : "Find fresh groceries by name, category or brand."}
        crumbs={[{ label: "Search" }]}
      />
      {!query ? (
        <div className="card p-6">
          <p className="mb-3 text-sm font-bold">Try searching for</p>
          <div className="flex flex-wrap gap-2">
            {[...new Set([...recent, ...searchSuggestions(categories)])].map((q) => (
              <Link key={q} href={ROUTES.searchFor(q)} className="rounded-full bg-sand px-4 py-2 text-sm font-semibold hover:bg-mint hover:text-primary">{q}</Link>
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorState title="Couldn't load results" message={error} onRetry={retry} />
      ) : products.length ? (
        <>
          <div className="mb-4 flex justify-end">
            <Select aria-label="Sort results" className="w-48" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} options={SORT_OPTIONS} />
          </div>
          <div aria-busy={loading} className={cn("transition-opacity", loading && "pointer-events-none opacity-50")}>
            <ProductGrid products={products} eagerCount={4} />
            <Pagination page={page} total={pages} onChange={(n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
          </div>
        </>
      ) : loading ? (
        <ProductGridSkeleton count={4} />
      ) : (
        <EmptyState icon={SearchX} title="No matching products" text={`We couldn't find anything for “${query}”. Try a different word or browse all products.`}>
          <Button href={ROUTES.shop}>Browse All Products</Button>
        </EmptyState>
      )}
    </div>
  );
}
