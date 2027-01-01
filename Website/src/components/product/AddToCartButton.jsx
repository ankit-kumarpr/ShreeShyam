"use client";

import { Plus } from "lucide-react";
import { lineKey, useCartStore } from "@/store/cartStore";
import { addToCart } from "@/hooks/useShopActions";
import Button from "@/components/common/Button";
import { getMaxQty } from "@/utils/pricing";
import { cn } from "@/utils/format";
import QuantitySelector from "./QuantitySelector";

export default function AddToCartButton({ product, label = "Add", size = "sm", className }) {
  const key = lineKey(product.id, product.defaultVariant);
  const qty = useCartStore((s) => s.items.find((i) => i.key === key)?.qty || 0);
  const setQty = useCartStore((s) => s.setQty);
  const max = getMaxQty(product);

  if (max <= 0) {
    return <Button size={size} pill disabled className={className}>Sold Out</Button>;
  }
  if (qty > 0) {
    return <QuantitySelector variant="solid" size={size} min={0} max={max} value={qty} onChange={(n) => setQty(key, n, product)} label={product.name} className={cn(className, "animate-pop")} />;
  }
  return (
    <Button size={size} pill onClick={() => addToCart(product)} aria-label={`Add ${product.name} to cart`} className={className}>
      {label} <Plus className="size-4" aria-hidden />
    </Button>
  );
}
