"use client";

import { Heart } from "lucide-react";
import { useWishlistStore } from "@/store/wishlistStore";
import { toggleWishlist } from "@/hooks/useShopActions";
import Button from "@/components/common/Button";
import { cn } from "@/utils/format";

export default function WishlistButton({ product, full, className }) {
  const saved = useWishlistStore((s) => s.ids.includes(product.id));
  const icon = <Heart key={String(saved)} className={cn("size-[18px]", saved && "animate-bump fill-red-500 text-red-500")} aria-hidden />;

  if (full) {
    return (
      <Button variant="outline" size="lg" block aria-pressed={saved} onClick={() => toggleWishlist(product)} className={className}>
        {icon} {saved ? "Saved to Wishlist" : "Add to Wishlist"}
      </Button>
    );
  }
  return (
    <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`} onClick={() => toggleWishlist(product)} className={cn("grid size-9 place-items-center rounded-full bg-white/90 text-ink/70 shadow-sm transition hover:scale-110 hover:text-red-500", className)}>
      {icon}
    </button>
  );
}
