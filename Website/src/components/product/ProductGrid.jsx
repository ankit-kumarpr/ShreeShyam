"use client";

import Carousel from "@/components/common/Carousel";
import { useLiveProducts } from "@/hooks/useProducts";
import { cn } from "@/utils/format";
import ProductCard from "./ProductCard";

const layouts = {
  wide: "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5",
  default: "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4",
};

export default function ProductGrid({ products, layout = "default", eagerCount = 0, label = "products", className }) {
  const live = useLiveProducts(products);

  if (layout === "rail") {
    return (
      <Carousel label={label} itemClassName="w-[46%] sm:w-[calc((100%-40px)/3)] lg:w-[calc((100%-60px)/4)] xl:w-[calc((100%-80px)/5)]">
        {live.map((p, i) => <ProductCard key={p.id} product={p} eager={i < eagerCount} />)}
      </Carousel>
    );
  }

  return (
    <div className={cn(layouts[layout], className)}>
      {live.map((p, i) => (
        <div key={p.id} className="min-w-0">
          <ProductCard product={p} eager={i < eagerCount} />
        </div>
      ))}
    </div>
  );
}
