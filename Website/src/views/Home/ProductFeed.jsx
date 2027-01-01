"use client";

import { useState } from "react";
import Button from "@/components/common/Button";
import ErrorState from "@/components/common/ErrorState";
import SectionHeader from "@/components/common/SectionHeader";
import { ProductGridSkeleton } from "@/components/common/Skeleton";
import ProductGrid from "@/components/product/ProductGrid";
import { useProductList } from "@/hooks/useProducts";
import { ROUTES } from "@/routes/paths";
import { fetchProducts } from "@/services/productService";
import { toast } from "@/store/uiStore";
import { HOME_QUERIES } from "@/utils/catalog";

// Full grid of products that grows a page at a time.
export default function ProductFeed({ initial }) {
  const first = useProductList(HOME_QUERIES.grid, initial);
  const [more, setMore] = useState({ items: [], page: 1 });
  const [loadingMore, setLoadingMore] = useState(false);

  if (!first.loading && !first.error && !first.products.length) return null;

  const seen = new Set(first.products.map((p) => p.id));
  const products = [...first.products, ...more.items.filter((p) => !seen.has(p.id))];

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = more.page + 1;
      const next = await fetchProducts({ ...HOME_QUERIES.grid, page });
      setMore((m) => ({ items: [...m.items, ...next.items], page }));
    } catch (error) {
      toast(error.message, { type: "error" });
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section className="container-x section-y">
      <SectionHeader eyebrow="Everyday essentials" title="Popular Products" href={ROUTES.shop} />
      {first.error ? (
        <ErrorState title="Couldn't load products" message={first.error} onRetry={first.retry} />
      ) : first.loading ? (
        <ProductGridSkeleton count={10} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" />
      ) : (
        <>
          <ProductGrid products={products} layout="wide" className="xl:grid-cols-4!" />
          {more.page < first.pages && (
            <div className="mt-8 text-center">
              <p className="mb-3 text-sm text-muted-strong">Showing {products.length} of {first.total} products</p>
              <Button variant="outline" pill loading={loadingMore} onClick={loadMore}>Load More Products</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
