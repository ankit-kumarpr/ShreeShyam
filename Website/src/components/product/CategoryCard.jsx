import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ShoppingBasket } from "lucide-react";
import { ROUTES } from "@/routes/paths";
import { pluralize } from "@/utils/format";

export default function CategoryCard({ category }) {
  return (
    <Link href={ROUTES.category(category.slug)} className="group tilt-card card flex h-full flex-col p-2 text-center">
      <div className="relative aspect-[5/4] overflow-hidden rounded-2xl" style={{ background: `radial-gradient(circle at 50% 45%, #fff, ${category.tint} 75%)` }}>
        {category.image ? (
          <Image src={category.image} alt="" fill sizes="(max-width: 640px) 40vw, (max-width: 1024px) 33vw, 240px" className="object-cover transition-transform duration-500 ease-out group-hover:scale-110" />
        ) : (
          <ShoppingBasket className="absolute inset-0 m-auto size-12 text-primary/40" strokeWidth={1.4} aria-hidden />
        )}
        <span className="absolute top-2 right-2 hidden size-8 place-items-center rounded-full bg-white text-primary opacity-0 shadow-sm transition-opacity group-hover:opacity-100 lg:grid">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      </div>
      <div className="px-1 py-3">
        <h3 className="text-sm leading-tight font-bold tracking-normal sm:text-[15px]">{category.name}</h3>
        <p className="mt-1 text-xs text-muted-strong">{pluralize(category.productCount, "product")}</p>
      </div>
    </Link>
  );
}
