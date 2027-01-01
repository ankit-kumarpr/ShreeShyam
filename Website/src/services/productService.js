import { CATALOG_PLATFORM, ENDPOINTS, PRODUCT_TTL_MS } from "@/constants/api";
import { isObjectId, locationParams } from "@/utils/catalog";
import { toImageSrc } from "@/utils/image";
import { get } from "./api/client";

const UNITS = { G: "g", KG: "kg", ML: "ml", L: "L", PCS: "pcs", PACK: "pack" };
const MAX_IDS = 100;

export const variantLabel = (v) => {
  const auto = `${v.quantity} ${v.unit}`;
  if (v.name && v.name.toUpperCase() !== auto.toUpperCase()) return v.name;
  return v.quantity ? `${v.quantity} ${UNITS[v.unit] || String(v.unit || "").toLowerCase()}`.trim() : v.name || "";
};

const toVariant = (v) => ({
  id: v._id,
  label: variantLabel(v),
  price: v.sellingPrice,
  mrp: v.mrp,
  stock: Math.max(0, Number(v.stock) || 0),
  maxQty: v.maxOrderQty || 10,
  image: toImageSrc(v.images?.[0], 800),
});

// Why stock is unknown for this shopper, or null when the numbers are real.
export const availabilityOf = (f) => (f?.enabled && !f.deliverable ? f.reason || "OUT_OF_ZONE" : null);

export function toProduct(raw, availability = null) {
  const variants = (raw.variants || []).map(toVariant);
  const preferred = variants.find((v) => v.stock > 0) || variants[0];
  const images = [...new Set([...(raw.images || []).map((src) => toImageSrc(src, 800)), ...variants.map((v) => v.image)].filter(Boolean))];
  return {
    id: raw._id,
    slug: raw.slug,
    name: raw.name,
    summary: raw.shortDescription || "",
    description: raw.description || raw.shortDescription || "",
    brand: raw.brand?.name || "",
    categoryId: raw.category?._id || "",
    categoryName: raw.category?.name || "",
    subcategory: raw.subCategory?.name || "",
    image: images[0] || null,
    gallery: images.map((src, i) => ({ src, alt: i ? `${raw.name}, image ${i + 1}` : raw.name })),
    attributes: (raw.attributes || []).filter((a) => a.name && a.value).map(({ name, value }) => ({ name, value: String(value) })),
    variants,
    defaultVariant: preferred?.id,
    stock: preferred?.stock || 0,
    availability,
  };
}

export async function fetchProducts(query = {}, { location, ...config } = {}) {
  const body = await get(ENDPOINTS.products, {
    ttl: PRODUCT_TTL_MS,
    params: { platform: CATALOG_PLATFORM, ...query, ...locationParams(location) },
    ...config,
  });
  const availability = availabilityOf(body.fulfillment);
  const { total = 0, page = 1, pages = 1 } = body.pagination || {};
  return { items: (body.data || []).map((p) => toProduct(p, availability)), total, page, pages, availability };
}

// One request per 100 ids. Results keep the caller's order.
export async function fetchProductsByIds(ids, options) {
  const unique = [...new Set(ids)].filter(isObjectId);
  const chunks = [];
  for (let i = 0; i < unique.length; i += MAX_IDS) chunks.push(unique.slice(i, i + MAX_IDS));
  const pages = await Promise.all(chunks.map((c) => fetchProducts({ ids: c.join(","), limit: c.length }, options)));
  const byId = new Map(pages.flatMap((p) => p.items).map((p) => [p.id, p]));
  return unique.map((id) => byId.get(id)).filter(Boolean);
}

export async function fetchProduct(id, { location, ...config } = {}) {
  if (!isObjectId(id)) return null;
  try {
    const body = await get(ENDPOINTS.product(id), {
      ttl: PRODUCT_TTL_MS,
      params: { platform: CATALOG_PLATFORM, ...locationParams(location) },
      ...config,
    });
    return toProduct(body.data, availabilityOf(body.fulfillment));
  } catch (error) {
    if (error.status === 404 || error.status === 400) return null;
    throw error;
  }
}
