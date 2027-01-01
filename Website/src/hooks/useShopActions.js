import { ROUTES } from "@/routes/paths";
import { useCartStore } from "@/store/cartStore";
import { useWishlistStore } from "@/store/wishlistStore";
import { toast, useUiStore } from "@/store/uiStore";
import { getMaxQty } from "@/utils/pricing";

const viewCart = { label: "View cart", href: ROUTES.cart };

// Stateless action helpers shared by every add-to-cart and wishlist control.
export function addToCart(product, variantId = product.defaultVariant, qty = 1, { silent = false } = {}) {
  const added = useCartStore.getState().addItem(product, variantId, qty);
  if (!added) {
    const max = getMaxQty(product, variantId);
    toast(max ? `You can add up to ${max} ${max === 1 ? "unit" : "units"} of ${product.name}` : `${product.name} is unavailable`, { type: "error" });
    return false;
  }
  useUiStore.getState().pulseCart();
  if (!silent) toast(`${product.name} added to cart`, { action: viewCart });
  return true;
}

export function addManyToCart(entries, message) {
  let added = 0;
  for (const { product, variantId, qty = 1 } of entries) {
    if (product && useCartStore.getState().addItem(product, variantId || product.defaultVariant, qty)) added++;
  }
  if (!added) {
    toast("These items are unavailable or already at the limit", { type: "error" });
    return 0;
  }
  useUiStore.getState().pulseCart();
  toast(message || `${added} items added to cart`, { action: viewCart });
  return added;
}

export function toggleWishlist(product) {
  const saved = useWishlistStore.getState().toggle(product.id);
  toast(saved ? `${product.name} saved to wishlist` : `${product.name} removed from wishlist`, {
    type: saved ? "success" : "info",
    action: saved ? { label: "View", href: ROUTES.wishlist } : undefined,
  });
}
