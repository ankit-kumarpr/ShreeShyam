"use client";

import Link from "next/link";
import { useCategoryLink } from "@/components/providers/CategoriesProvider";
import { ROUTES } from "@/routes/paths";
import { getDiscount, getVariant } from "@/utils/pricing";
import { cn } from "@/utils/format";
import AddToCartButton from "./AddToCartButton";
import Price from "./Price";
import ProductImage from "./ProductImage";
import StockIndicator from "./StockIndicator";
import TiltCard from "./TiltCard";
import WishlistButton from "./WishlistButton";

export default function ProductCard({ product, eager }) {
  const variant = getVariant(product);
  const discount = getDiscount(variant);
  const categoryHref = useCategoryLink(product.categoryId);
  const href = ROUTES.product(product);
  const soldOut = !product.availability && product.stock <= 0;
  const more = product.variants.length - 1;

  return (
    <TiltCard className="group card relative flex h-full flex-col p-2 sm:p-2.5">
      <Link href={href} tabIndex={-1} aria-hidden className="block">
        <ProductImage
          src={variant.image || product.image}
          alt=""
          eager={eager}
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 240px"
          className="aspect-square"
          imgClassName={cn("transition-transform duration-500 ease-out group-hover:scale-110", soldOut && "opacity-50 grayscale")}
        />
      </Link>
      {discount > 0 && (
        <span className="pointer-events-none absolute top-3.5 left-3.5 rounded-lg bg-fresh-700 px-2 py-1 text-[11px] leading-none font-extrabold text-white shadow-sm sm:top-4 sm:left-4">
          {discount}% OFF
        </span>
      )}
      <WishlistButton product={product} className="absolute top-3 right-3 sm:top-4 sm:right-4" />

      <div className="flex flex-1 flex-col px-1 pt-3 pb-1 sm:px-1.5">
        <Link href={categoryHref} className="truncate text-[11px] font-semibold tracking-wide text-muted-strong uppercase hover:text-primary">
          {product.categoryName}
        </Link>
        <h3 className="mt-1 text-sm leading-snug font-bold tracking-normal sm:text-[15px]">
          <Link href={href} className="line-clamp-2 hover:text-primary">{product.name}</Link>
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-xs text-muted-strong">{variant.label}{more > 0 && ` · +${more} more`}</span>
          <StockIndicator stock={product.stock} availability={product.availability} />
        </div>
        <div className="mt-auto flex flex-col gap-2.5 pt-3">
          <Price price={variant.price} mrp={variant.mrp} />
          <AddToCartButton product={product} label="Add to Cart" className="w-full" />
        </div>
      </div>
    </TiltCard>
  );
}
