"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/common/PageHeader";
import SyncNotice from "@/components/common/SyncNotice";
import { ListSkeleton } from "@/components/common/Skeleton";
import ProductImage from "@/components/product/ProductImage";
import Price from "@/components/product/Price";
import StockIndicator from "@/components/product/StockIndicator";
import AddToCartButton from "@/components/product/AddToCartButton";
import { useProductsByIds } from "@/hooks/useProducts";
import { addManyToCart } from "@/hooks/useShopActions";
import { ROUTES } from "@/routes/paths";
import { useWishlistStore } from "@/store/wishlistStore";
import { confirmDialog, toast } from "@/store/uiStore";
import { getDiscount, getMaxQty, getVariant } from "@/utils/pricing";

export default function WishlistPage() {
  const ids = useWishlistStore((s) => s.ids);
  const remove = useWishlistStore((s) => s.remove);
  const clear = useWishlistStore((s) => s.clear);
  const removeMany = useWishlistStore((s) => s.removeMany);
  const { products, missing, loading, error, retry } = useProductsByIds(ids);
  const ready = !loading && !error;

  // Drop saved products the store no longer sells.
  useEffect(() => { if (missing.length) removeMany(missing); }, [missing, removeMany]);

  const clearAll = async () => {
    if (await confirmDialog({ title: "Clear wishlist?", message: "All saved items will be removed.", confirmLabel: "Clear All" })) {
      clear();
      toast("Wishlist cleared", { type: "info" });
    }
  };

  return (
    <div className="container-x py-6 sm:py-8">
      <PageHeader
        title="My Wishlist"
        count={ready ? products.length : undefined}
        crumbs={[{ label: "Wishlist" }]}
        action={ready && products.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => addManyToCart(products.filter((p) => getMaxQty(p) > 0).map((product) => ({ product })), "Wishlist items added to cart")}>
              <ShoppingCart className="size-4" aria-hidden /> Add All to Cart
            </Button>
            <button type="button" onClick={clearAll} className="px-3 text-sm font-bold text-red-600 hover:underline">Clear All</button>
          </div>
        )}
      />
      <SyncNotice />
      {loading ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState title="Couldn't load your wishlist" message="Please check your connection and try again." onRetry={retry} />
      ) : products.length === 0 ? (
        <EmptyState icon={Heart} title="Your wishlist is empty" text="Tap the heart on any product to save it here for later.">
          <Button href={ROUTES.shop}>Explore Products</Button>
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {products.map((p) => {
            const v = getVariant(p);
            return (
              <li key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
                <Link href={ROUTES.product(p)}><ProductImage src={p.image} alt={p.name} className="size-20 sm:size-24" sizes="96px" /></Link>
                <div className="min-w-0 flex-1">
                  <Link href={ROUTES.product(p)} className="block truncate font-bold hover:text-primary">{p.name}</Link>
                  <p className="text-xs text-muted-strong">{p.categoryName} · {v.label}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Price price={v.price} mrp={v.mrp} unit={v.label} size="sm" />
                    {getDiscount(v) > 0 && <span className="text-xs font-bold text-fresh-700">{getDiscount(v)}% OFF</span>}
                  </div>
                  <StockIndicator stock={p.stock} availability={p.availability} className="mt-1" />
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <AddToCartButton product={p} label="Add to Cart" size="md" className="flex-1 sm:w-44 sm:flex-none" />
                  <button type="button" onClick={() => { remove(p.id); toast(`${p.name} removed from wishlist`, { type: "info" }); }} aria-label={`Remove ${p.name} from wishlist`} className="grid size-11 place-items-center rounded-xl text-red-500 hover:bg-red-50">
                    <Trash2 className="size-5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
