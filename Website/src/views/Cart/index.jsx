"use client";

import { useMemo } from "react";
import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import PageHeader from "@/components/common/PageHeader";
import SyncNotice from "@/components/common/SyncNotice";
import SectionHeader from "@/components/common/SectionHeader";
import { ListSkeleton } from "@/components/common/Skeleton";
import CheckoutGate from "@/components/cart/CheckoutGate";
import LineItem from "@/components/cart/LineItem";
import OrderSummary from "@/components/cart/OrderSummary";
import ProductGrid from "@/components/product/ProductGrid";
import { useCart, useCartSync } from "@/hooks/useCart";
import { useProductList } from "@/hooks/useProducts";
import { useHydrated } from "@/hooks/useUi";
import { ROUTES } from "@/routes/paths";
import { useCartStore } from "@/store/cartStore";
import { confirmDialog } from "@/store/uiStore";
import { HOME_QUERIES } from "@/utils/catalog";
import { pluralize } from "@/utils/format";

export default function CartPage() {
  const hydrated = useHydrated();
  const sync = useCartSync();
  const { lines, blocker } = useCart();
  const clear = useCartStore((s) => s.clear);

  const clearAll = async () => {
    const ok = await confirmDialog({ title: "Clear your cart?", message: "All items will be removed from your cart.", confirmLabel: "Clear Cart" });
    if (ok) clear();
  };

  const { products } = useProductList(hydrated ? HOME_QUERIES.latest : null);
  const suggestions = useMemo(() => products.filter((p) => !lines.some((l) => l.productId === p.id)).slice(0, 5), [products, lines]);

  return (
    <div className="container-x py-6 sm:py-8">
      <PageHeader
        title="Your Cart"
        count={hydrated ? pluralize(lines.reduce((n, l) => n + l.qty, 0), "item") : undefined}
        crumbs={[{ label: "Cart" }]}
        action={hydrated && lines.length > 0 && (
          <button type="button" onClick={clearAll} className="flex items-center gap-1.5 text-sm font-bold text-red-600 hover:underline">
            <Trash2 className="size-4" aria-hidden /> Clear Cart
          </button>
        )}
      />
      <SyncNotice />
      {!hydrated ? (
        <ListSkeleton />
      ) : lines.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="Your cart is empty" text="Looks like you haven't added anything yet. Explore fresh picks and fill your basket.">
          <Button href={ROUTES.shop}>Start Shopping <ArrowRight className="size-4" aria-hidden /></Button>
          <Button href={ROUTES.offers} variant="outline">View Offers</Button>
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <ul className="space-y-3">{lines.map((l) => <LineItem key={l.key} line={l} />)}</ul>
          <div className="lg:sticky lg:top-28">
            <OrderSummary action={<CheckoutGate blocker={blocker} sync={sync} />} />
          </div>
        </div>
      )}
      {suggestions.length > 0 && (
        <section className="mt-12">
          <SectionHeader title="You May Also Like" href={ROUTES.shop} />
          <ProductGrid products={suggestions} layout="rail" />
        </section>
      )}
    </div>
  );
}
