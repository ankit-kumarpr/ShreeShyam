import { STORAGE_KEYS } from "@/constants/commerce";
import { getMaxQty } from "@/utils/pricing";
import { createPersistedStore } from "./persist";

export const lineKey = (productId, variantId) => `${productId}:${variantId}`;

const clamp = (product, variantId, qty) => Math.max(0, Math.min(qty, getMaxQty(product, variantId)));

// Each line keeps a product snapshot so the cart renders instantly; useCart refreshes it.
export const useCartStore = createPersistedStore(STORAGE_KEYS.cart, (set, get) => ({
  items: [],
  // Customer id once the cart belongs to an account; null for a guest cart.
  owner: null,
  // Guest items waiting to be merged into the account cart.
  pendingMerge: null,
  couponCode: null,
  // Server-calculated totals and charges for a signed-in cart.
  bill: null,

  addItem: (product, variantId, qty = 1) => {
    const key = lineKey(product.id, variantId);
    const existing = get().items.find((i) => i.key === key);
    const next = clamp(product, variantId, (existing?.qty || 0) + qty);
    if (next === 0 || next <= (existing?.qty || 0)) return false;
    if (existing) {
      set((s) => ({ items: s.items.map((i) => (i.key === key ? { ...i, product, qty: next } : i)) }));
    } else {
      set((s) => ({ items: [...s.items, { key, productId: product.id, variantId, qty: next, product }] }));
    }
    return true;
  },
  setQty: (key, qty, product) =>
    set((s) => ({
      items: s.items
        .map((i) => {
          if (i.key !== key) return i;
          const latest = product || i.product;
          // Lowering the quantity is always allowed, even when stock has dropped.
          return { ...i, product: latest, qty: qty < i.qty ? qty : clamp(latest, i.variantId, qty) || i.qty };
        })
        .filter((i) => i.qty > 0),
    })),
  syncProducts: (products) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    set((s) => ({ items: s.items.map((i) => (byId.has(i.productId) ? { ...i, product: byId.get(i.productId) } : i)) }));
  },
  removeItem: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key) })),
  clear: () => set({ items: [], couponCode: null }),
  applyCoupon: (code) => set({ couponCode: code }),
  removeCoupon: () => set({ couponCode: null }),
}));

export const selectCartCount = (s) => s.items.reduce((n, i) => n + i.qty, 0);
