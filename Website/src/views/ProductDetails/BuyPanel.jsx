"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, ShieldCheck, ShoppingCart, Truck, Zap } from "lucide-react";
import Button from "@/components/common/Button";
import Price from "@/components/product/Price";
import QuantitySelector from "@/components/product/QuantitySelector";
import StockIndicator from "@/components/product/StockIndicator";
import WishlistButton from "@/components/product/WishlistButton";
import { addToCart } from "@/hooks/useShopActions";
import { ROUTES } from "@/routes/paths";
import { lineKey, useCartStore } from "@/store/cartStore";
import { cn } from "@/utils/format";
import { getDiscount, getMaxQty } from "@/utils/pricing";

const perks = [[Truck, "Fast Delivery", "To your doorstep"], [ShieldCheck, "Secure Payment", "Online or COD"], [RotateCcw, "Easy Returns", "Hassle-free refunds"]];

export default function BuyPanel({ product, variant, onVariantChange }) {
  const router = useRouter();
  const [chosenQty, setQty] = useState(1);
  const inCart = useCartStore((s) => s.items.some((i) => i.key === lineKey(product.id, variant.id)));
  const max = getMaxQty(product, variant.id);
  const qty = Math.min(chosenQty, Math.max(max, 1));
  const out = max <= 0;
  const discount = getDiscount(variant);

  const buyNow = () => {
    if (addToCart(product, variant.id, qty, { silent: true }) || inCart) router.push(ROUTES.checkout);
  };

  return (
    <div>
      {product.brand && <p className="mb-2 text-xs font-bold tracking-[0.14em] text-fresh-700 uppercase">{product.brand}</p>}
      <h1 className="text-2xl sm:text-4xl">{product.name}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Price price={variant.price} mrp={variant.mrp} size="lg" />
        {discount > 0 && <span className="rounded-lg bg-mint px-2 py-1 text-xs font-extrabold text-primary">{discount}% OFF</span>}
      </div>
      <p className="mt-1 text-xs text-muted-strong">Inclusive of all taxes</p>
      {product.summary && <p className="mt-4 max-w-lg leading-relaxed text-muted-strong">{product.summary}</p>}

      <fieldset className="mt-6">
        <legend className="mb-2 text-sm font-bold">Pack Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.variants.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === variant.id} onClick={() => { onVariantChange(v.id); setQty(1); }} className={cn("rounded-xl border px-4 py-2 text-sm font-bold transition-colors", v.id === variant.id ? "border-primary bg-mint text-primary" : "border-line bg-white hover:border-primary/40", !product.availability && v.stock <= 0 && "opacity-60")}>
              {v.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        {!out && (
          <div>
            <p className="mb-2 text-sm font-bold">Quantity</p>
            <QuantitySelector value={qty} onChange={setQty} max={max} label={product.name} />
          </div>
        )}
        <StockIndicator stock={variant.stock} availability={product.availability} className={out ? "" : "mt-6"} />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {out ? (
          <Button size="lg" disabled>Sold Out</Button>
        ) : (
          <>
            <Button size="lg" onClick={() => addToCart(product, variant.id, qty)}><ShoppingCart className="size-4" aria-hidden /> Add to Cart</Button>
            <Button size="lg" variant="dark" onClick={buyNow}><Zap className="size-4" aria-hidden /> Buy Now</Button>
          </>
        )}
        <WishlistButton product={product} full className={out ? "" : "sm:col-span-2"} />
      </div>

      <ul className="mt-6 grid grid-cols-3 gap-2">
        {perks.map(([Icon, title, text]) => (
          <li key={title} className="rounded-2xl bg-white p-3 text-center ring-1 ring-line">
            <Icon className="mx-auto size-5 text-primary" aria-hidden />
            <p className="mt-1.5 text-xs font-bold">{title}</p>
            <p className="text-[11px] text-muted-strong">{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
