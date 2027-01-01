"use client";

import { selectCartCount, useCartStore } from "@/store/cartStore";
import { useWishlistStore } from "@/store/wishlistStore";
import { useUiStore } from "@/store/uiStore";

export default function CountBadge({ type }) {
  const cart = useCartStore(selectCartCount);
  const wish = useWishlistStore((s) => s.ids.length);
  const pulse = useUiStore((s) => s.cartPulse);
  const count = type === "cart" ? cart : wish;
  if (!count) return null;
  return (
    <span key={type === "cart" ? pulse : count} className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] animate-bump place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-forest">
      {count}
      <span className="sr-only"> items</span>
    </span>
  );
}
