import { useEffect, useMemo } from "react";
import { useCartStore } from "@/store/cartStore";
import { cartSignature, reloadCart, useSyncStore } from "@/store/customerSync";
import { useLocationStore } from "@/store/locationStore";
import { estimateTotals, getCartBlocker, getVariant } from "@/utils/pricing";
import { useProductsByIds } from "./useProducts";

const NONE = [];

export function useCart() {
  const items = useCartStore((s) => s.items);
  const bill = useCartStore((s) => s.bill);
  const signedIn = useCartStore((s) => Boolean(s.owner));

  return useMemo(() => {
    const lines = items.map((item) => {
      const variant = getVariant(item.product, item.variantId);
      return { ...item, variant, total: variant.price * item.qty };
    });
    // Server totals are trusted only while they describe the lines on screen.
    const fresh = signedIn && bill?.signature === cartSignature({ items });
    return {
      lines,
      signedIn,
      estimate: estimateTotals(lines),
      bill: fresh ? bill : null,
      charges: signedIn ? bill?.charges : null,
      blocker: getCartBlocker(lines),
    };
  }, [items, bill, signedIn]);
}

// Refreshes price and stock for every cart line in one request.
export function useCartSync() {
  const owner = useCartStore((s) => s.owner);
  const ready = useSyncStore((s) => s.ready);
  const location = useLocationStore((s) => s.location);
  const idsKey = useCartStore((s) => [...new Set(s.items.map((i) => i.productId))].join(","));
  const ids = useMemo(() => (!owner && idsKey ? idsKey.split(",") : NONE), [owner, idsKey]);
  const { products, missing, loading, error, retry } = useProductsByIds(ids);

  useEffect(() => {
    if (owner && useSyncStore.getState().ready) reloadCart();
  }, [owner, location]);

  useEffect(() => {
    const { items, syncProducts } = useCartStore.getState();
    const gone = items
      .filter((i) => missing.includes(i.productId) && (i.product.stock > 0 || i.product.availability))
      .map((i) => ({ ...i.product, stock: 0, availability: null, variants: i.product.variants.map((v) => ({ ...v, stock: 0 })) }));
    const changed = products.filter((p) => items.some((i) => i.productId === p.id && i.product !== p));
    if (changed.length || gone.length) syncProducts([...changed, ...gone]);
  }, [products, missing]);

  return owner ? { checking: !ready, error: false, retry } : { checking: loading, error, retry };
}
