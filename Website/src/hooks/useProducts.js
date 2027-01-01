import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchProducts } from "@/services/productService";
import { useLocationStore } from "@/store/locationStore";
import { loadProducts, rememberProducts, scopeOf, useProductStore } from "@/store/productStore";
import { useApi } from "./useApi";
import { useHydrated } from "./useUi";

const EMPTY = [];

// Paginated, filtered product list. `initial` is the server result for the first query.
export function useProductList(query, initial) {
  const hydrated = useHydrated();
  const location = useLocationStore((s) => s.location);
  const queryKey = query ? JSON.stringify(query) : null;
  const [seedKey] = useState(() => (initial?.data ? queryKey : null));

  // Only the in-stock filter changes which products match; otherwise stock is overlaid per product.
  const scoped = Boolean(query?.inStockOnly);
  const key = queryKey && (!scoped || hydrated) ? `${queryKey}|${scoped ? scopeOf(location) : ""}` : null;
  const seed = seedKey && seedKey === queryKey ? initial.data : undefined;

  const result = useApi(key, async () => {
    const page = await fetchProducts(query, { location: scoped ? location : null });
    if (scoped) rememberProducts(page.items, location);
    return page;
  }, seed);

  const page = result.data;
  return {
    products: page?.items || EMPTY,
    total: page?.total || 0,
    pages: page?.pages || 1,
    loading: result.loading || (Boolean(queryKey) && !key),
    error: result.error,
    retry: result.retry,
  };
}

function useLoadedProducts(ids, enabled) {
  const location = useLocationStore((s) => s.location);
  const scope = scopeOf(location);
  const store = useProductStore();
  const idsKey = enabled ? ids.join(",") : "";
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (idsKey) loadProducts(idsKey.split(","), location);
  }, [idsKey, location, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { store: store.scope === scope ? store : null, location, retry };
}

// Swaps in stock for the shopper's location. All callers on a page share one request.
export function useLiveProducts(products) {
  const needsStock = products.some((p) => p.availability === "LOCATION_REQUIRED");
  const hasLocation = useLocationStore((s) => Boolean(s.location));
  const ids = useMemo(() => products.filter((p) => p.availability === "LOCATION_REQUIRED").map((p) => p.id), [products]);
  const { store } = useLoadedProducts(ids, needsStock && hasLocation);

  return useMemo(() => {
    if (!needsStock || !hasLocation) return products;
    return products.map((p) => {
      if (p.availability !== "LOCATION_REQUIRED") return p;
      if (store?.byId[p.id]) return store.byId[p.id];
      return { ...p, availability: store?.failed[p.id] ? "ERROR" : store?.missing[p.id] ? null : "LOADING" };
    });
  }, [products, needsStock, hasLocation, store]);
}

export function useLiveProduct(product) {
  const list = useMemo(() => [product], [product]);
  return useLiveProducts(list)[0];
}

export function useProductsByIds(ids) {
  const hydrated = useHydrated();
  const { store, retry } = useLoadedProducts(ids, hydrated);
  return useMemo(() => {
    const products = ids.map((id) => store?.byId[id]).filter(Boolean);
    const unresolved = ids.filter((id) => !store?.byId[id] && !store?.missing[id]);
    const error = unresolved.some((id) => store?.failed[id]);
    return { products, missing: ids.filter((id) => store?.missing[id]), loading: !hydrated || (unresolved.length > 0 && !error), error, retry };
  }, [ids, store, hydrated, retry]);
}
