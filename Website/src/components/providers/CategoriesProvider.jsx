"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { ROUTES } from "@/routes/paths";
import { fetchCategories } from "@/services/categoryService";

const CategoriesContext = createContext(null);

// Holds the single server-fetched category list for the whole app.
export default function CategoriesProvider({ initial, children }) {
  const [retried, setRetried] = useState(null);
  const [retrying, setRetrying] = useState(false);

  const retry = useCallback(async () => {
    setRetrying(true);
    try {
      setRetried({ data: await fetchCategories(), error: null });
    } catch (error) {
      setRetried({ data: [], error: error.message });
    } finally {
      setRetrying(false);
    }
  }, []);

  // A cached server failure may be stale, so try once more from the browser.
  useEffect(() => {
    if (!initial.error) return;
    let active = true;
    fetchCategories()
      .then((data) => active && setRetried({ data, error: null }))
      .catch(() => {});
    return () => { active = false; };
  }, [initial.error]);

  const value = useMemo(() => {
    const { data, error } = initial.error && retried ? retried : initial;
    return { categories: data, byId: new Map(data.map((c) => [c.id, c])), error, retrying, retry };
  }, [initial, retried, retrying, retry]);

  return <CategoriesContext value={value}>{children}</CategoriesContext>;
}

export const useCategories = () => use(CategoriesContext);

// Products carry only a category id; the slug comes from the shared list.
export function useCategoryLink(categoryId) {
  const category = use(CategoriesContext).byId.get(categoryId);
  return category ? ROUTES.category(category.slug) : ROUTES.shop;
}
