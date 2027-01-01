"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import ProductImage from "@/components/product/ProductImage";
import QuantitySelector from "@/components/product/QuantitySelector";
import StockIndicator from "@/components/product/StockIndicator";
import Price from "@/components/product/Price";
import { ROUTES } from "@/routes/paths";
import { useCartStore } from "@/store/cartStore";
import { confirmDialog } from "@/store/uiStore";
import { formatPrice } from "@/utils/format";
import { getMaxQty } from "@/utils/pricing";

export default function LineItem({ line }) {
  const setQty = useCartStore((s) => s.setQty);
  const removeItem = useCartStore((s) => s.removeItem);
  const { product, variant, qty, key } = line;
  const href = ROUTES.product(product);
  const max = getMaxQty(product, variant.id);

  const remove = async () => {
    const ok = await confirmDialog({ title: "Remove item?", message: `${product.name} (${variant.label}) will be removed from your cart.`, confirmLabel: "Remove" });
    if (ok) removeItem(key);
  };

  return (
    <li className="card flex gap-3 p-3 sm:gap-4 sm:p-4">
      <Link href={href} tabIndex={-1} aria-hidden>
        <ProductImage src={product.image} alt="" className="size-20 sm:size-24" sizes="96px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={href} className="block truncate text-[15px] font-bold hover:text-primary">{product.name}</Link>
            <p className="text-xs text-muted-strong">{product.categoryName}</p>
            <Price price={variant.price} mrp={variant.mrp} unit={variant.label} size="sm" className="mt-1" />
            {!product.availability && qty > max && (
              max > 0
                ? <p className="mt-1 text-xs font-semibold text-red-600">Only {max} available</p>
                : <StockIndicator stock={0} className="mt-1" />
            )}
          </div>
          <button type="button" onClick={remove} aria-label={`Remove ${product.name}`} className="grid size-9 shrink-0 place-items-center rounded-lg text-red-500 hover:bg-red-50">
            <Trash2 className="size-[18px]" />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <QuantitySelector size="sm" min={1} max={max} value={qty} onChange={(n) => setQty(key, n)} label={product.name} />
          <span className="text-base font-extrabold tabular-nums">{formatPrice(line.total)}</span>
        </div>
      </div>
    </li>
  );
}
