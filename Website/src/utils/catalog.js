import { PAGE_SIZE, SALE_MIN_DISCOUNT, SORT_OPTIONS } from "@/constants/commerce";

export const isObjectId = (id) => /^[a-f\d]{24}$/i.test(String(id || ""));

// The API resolves products by id, so the id rides at the end of a readable URL.
export const productPath = ({ slug, id }) => (slug ? `${slug}-${id}` : id);
export const productIdFromPath = (path) => String(path || "").match(/(?:^|-)([a-f\d]{24})$/i)?.[1] || null;

// Rounded to match the backend cache key (~100 m).
export const locationParams = (location) =>
  location ? { lat: Number(location.lat).toFixed(3), lng: Number(location.lng).toFixed(3) } : {};

export const normalizeSort = (sort) => (SORT_OPTIONS.some((o) => o.value === sort) ? sort : "recommended");

export const defaultFilters = (category = "") => ({ category, subcategory: "", maxPrice: null, inStock: false, onSale: false });

export function toProductQuery({ filters = {}, sort, page = 1, search, limit = PAGE_SIZE } = {}) {
  const query = { page, limit };
  if (filters.category) query.category = filters.category;
  if (filters.subcategory) query.subCategory = filters.subcategory;
  if (filters.maxPrice) query.maxPrice = filters.maxPrice;
  if (filters.inStock) query.inStockOnly = "true";
  if (filters.onSale) query.minDiscount = SALE_MIN_DISCOUNT;
  if (search) query.search = search;
  if (normalizeSort(sort) !== "recommended") query.sort = sort;
  return query;
}

// "Atta, Rice & Dal" -> "Atta": a short term the search API can match.
export const searchSuggestions = (categories, count = 6) =>
  [...new Set(categories.map((c) => c.name.split(/,|&|\band\b/i)[0].trim()).filter(Boolean))].slice(0, count);

export const DEALS_QUERY = { tag: "deal", sort: "discount", limit: PAGE_SIZE };

export const HOME_QUERIES = {
  latest: { limit: 10 },
  grid: { limit: 24 },
  featured: { featured: "true", limit: 20 },
  deals: { tag: "deal", sort: "discount", limit: 10 },
};
