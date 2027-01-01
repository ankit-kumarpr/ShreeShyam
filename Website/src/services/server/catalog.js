import { cache } from "react";
import { CACHE_TAGS } from "@/constants/api";
import { PRICE_FILTER_MAX } from "@/constants/commerce";
import { fetchCategories } from "@/services/categoryService";
import { fetchPublicCoupons } from "@/services/couponService";
import { fetchProduct, fetchProducts } from "@/services/productService";
import { cachedResult } from "./cache";

async function loadCategories() {
  "use cache";
  return cachedResult(CACHE_TAGS.categories, () => fetchCategories(), { fallback: [] });
}

// Every component in a render shares this one result.
export const getCategoriesResult = cache(loadCategories);

export async function getCategoryBySlug(slug) {
  const { data, error } = await getCategoriesResult();
  if (error) throw new Error(error);
  return data.find((c) => c.slug === slug) || null;
}

export async function getProductsResult(query) {
  "use cache";
  return cachedResult(CACHE_TAGS.products, () => fetchProducts(query));
}

export async function getCouponsResult() {
  "use cache";
  return cachedResult(CACHE_TAGS.coupons, fetchPublicCoupons, { fallback: [] });
}

// Upper bound for the price slider.
export async function getMaxPrice(categoryId = "") {
  const query = { sort: "priceHigh", limit: 1, ...(categoryId && { category: categoryId }) };
  const { data } = await getProductsResult(query);
  const top = data?.items[0];
  if (!top) return data ? 100 : PRICE_FILTER_MAX;
  return Math.max(100, Math.ceil(Math.max(...top.variants.map((v) => v.price)) / 50) * 50);
}

async function loadProduct(id) {
  "use cache";
  return cachedResult(CACHE_TAGS.products, () => fetchProduct(id));
}

export const getProductResult = cache(loadProduct);

// Same-category products first, topped up with others. Both calls run together.
export async function getRelatedProducts(product, limit = 5) {
  const [same, others] = await Promise.all([
    getProductsResult({ category: product.categoryId, limit: limit + 1 }),
    getProductsResult({ limit: limit * 2 + 1 }),
  ]);
  const related = new Map();
  for (const p of [...(same.data?.items || []), ...(others.data?.items || [])]) {
    if (p.id !== product.id && related.size < limit) related.set(p.id, p);
  }
  return [...related.values()];
}
