"use client";

import { useState } from "react";
import Link from "next/link";
import Breadcrumbs from "@/components/common/Breadcrumbs";
import PromoBanners from "@/components/common/PromoBanners";
import SectionHeader from "@/components/common/SectionHeader";
import Tabs from "@/components/common/Tabs";
import ProductGrid from "@/components/product/ProductGrid";
import { useCategoryLink } from "@/components/providers/CategoriesProvider";
import { useLiveProduct } from "@/hooks/useProducts";
import { ROUTES } from "@/routes/paths";
import { getDiscount, getVariant } from "@/utils/pricing";
import BuyPanel from "./BuyPanel";
import Gallery from "./Gallery";

const tabs = [{ id: "description", label: "Description" }, { id: "delivery", label: "Delivery Info" }];

export default function ProductDetails({ product: initial, related, banners = [] }) {
  const product = useLiveProduct(initial);
  const [tab, setTab] = useState("description");
  const [variantId, setVariantId] = useState(null);
  const variant = getVariant(product, variantId);
  const categoryHref = useCategoryLink(product.categoryId);
  const specs = [["Brand", product.brand], ["Category", product.categoryName], ["Type", product.subcategory], ...product.attributes.map((a) => [a.name, a.value])]
    .filter(([, value]) => value);

  return (
    <div className="container-x py-6 sm:py-8">
      <Breadcrumbs items={[{ label: "Shop", href: ROUTES.shop }, { label: product.categoryName, href: categoryHref }, { label: product.name }]} />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <Gallery key={variant.image || "default"} images={product.gallery} focus={variant.image} name={product.name} discount={getDiscount(variant)} />
        <BuyPanel product={product} variant={variant} onVariantChange={setVariantId} />
      </div>

      <section className="mt-12">
        <Tabs tabs={tabs} value={tab} onChange={setTab} variant="line" label="Product information" />
        <div className="mt-6">
          {tab === "description" && (
            <div className="max-w-3xl space-y-5 animate-fade">
              {product.description && <p className="leading-relaxed whitespace-pre-line text-ink/80">{product.description}</p>}
              <dl className="grid gap-3 sm:grid-cols-2">
                {specs.map(([k, v], i) => (
                  <div key={`${k}-${i}`} className="flex justify-between gap-4 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-line">
                    <dt className="text-muted-strong">{k}</dt>
                    <dd className="text-right font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {tab === "delivery" && (
            <div className="max-w-2xl animate-fade space-y-3 text-sm leading-relaxed text-ink/80">
              <p>Availability depends on your delivery location. Set your location to see what we can deliver to you.</p>
              <Link href={ROUTES.shipping} className="font-bold text-primary hover:underline">Read the full shipping policy</Link>
            </div>
          )}
        </div>
      </section>

      <PromoBanners banners={banners} className="mt-12" />

      {related.length > 0 && (
        <section className="mt-12">
          <SectionHeader title="Related Products" href={ROUTES.shop} />
          <ProductGrid products={related} layout="rail" label="related products" />
        </section>
      )}
    </div>
  );
}
