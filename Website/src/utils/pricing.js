import { LOW_STOCK_THRESHOLD, MAX_QTY_PER_ITEM } from "@/constants/commerce";

export const getVariant = (product, variantId) =>
  product.variants.find((v) => v.id === (variantId || product.defaultVariant)) || product.variants[0];

export const getDiscount = ({ price, mrp }) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

// Until warehouse stock is known for a deliverable location, shoppers can still
// fill the cart. Availability is enforced before checkout (see getCartBlocker).
export function getMaxQty(product, variantId) {
  const variant = getVariant(product, variantId);
  const limit = variant.maxQty || MAX_QTY_PER_ITEM;
  if (product.availability) return limit;
  return Math.max(0, Math.min(variant.stock ?? product.stock, limit));
}

// Only known stock problems block checkout here. Without a location the
// delivery address decides availability on the checkout page.
export function getCartBlocker(lines) {
  const short = lines.some((l) => !l.product.availability && l.qty > getMaxQty(l.product, l.variantId));
  return short ? "Some items aren't available in this quantity at your location. Update or remove them to continue." : null;
}

export function getStockStatus(stock, availability) {
  if (availability === "LOADING") return { id: "unknown", label: "Checking stock…" };
  if (availability === "LOCATION_REQUIRED") return { id: "unknown", label: "" };
  if (availability === "OUT_OF_ZONE") return { id: "out", label: "Not deliverable" };
  if (availability === "ERROR") return { id: "unknown", label: "Stock unavailable" };
  if (stock <= 0) return { id: "out", label: "Out of stock" };
  if (stock <= LOW_STOCK_THRESHOLD) return { id: "low", label: `Only ${stock} left` };
  return { id: "in", label: "In stock" };
}

// Local estimate shown to guests and while the server total is loading.
export function estimateTotals(lines) {
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const mrpTotal = lines.reduce((sum, l) => sum + Math.max(l.variant.mrp, l.variant.price) * l.qty, 0);
  return { itemCount: lines.reduce((n, l) => n + l.qty, 0), subtotal, savings: mrpTotal - subtotal };
}
