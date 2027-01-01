"use client";

import ErrorState from "@/components/common/ErrorState";
import SectionHeader from "@/components/common/SectionHeader";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import { useProductList } from "@/hooks/useProducts";
import ProductGrid from "./ProductGrid";

// A titled row of products. Hidden when the query has no results.
export default function ProductSection({ query, initial, limit, className, layout = "rail", ...header }) {
  const { products, loading, error, retry } = useProductList(query, initial);
  if (!loading && !error && !products.length) return null;

  return (
    <section className={className}>
      <SectionHeader {...header} />
      {error ? (
        <ErrorState title="Couldn't load products" message={error} onRetry={retry} />
      ) : loading ? (
        <ProductGridSkeleton count={5} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" />
      ) : (
        <ProductGrid products={limit ? products.slice(0, limit) : products} layout={layout} label={header.title} />
      )}
    </section>
  );
}
