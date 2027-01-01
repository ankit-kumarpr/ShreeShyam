import { Suspense } from "react";
import PageBanner from "@/components/common/PageBanner";
import PageSkeleton from "@/components/common/Skeleton";
import CatalogView from "@/views/Shop/CatalogView";
import { ROUTES } from "@/routes/paths";
import { getMaxPrice, getProductsResult } from "@/services/server/catalog";
import { normalizeSort, toProductQuery } from "@/utils/catalog";

export const metadata = { title: "Shop", description: "Browse ghee, chai, rice, dairy, snacks and daily kitchen essentials." };

export default function Page({ searchParams }) {
  return (
    <>
      <PageBanner eyebrow="All groceries" title="Shop Kitchen Staples" subtitle="Ghee, chai, rice and everyday essentials" theme="green" image="/images/banners/staples.webp" />
      <Suspense fallback={<PageSkeleton />}>
        <ShopCatalog searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ShopCatalog({ searchParams }) {
  const params = await searchParams;
  const sort = normalizeSort(params.sort);
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const [initial, maxPrice] = await Promise.all([getProductsResult(toProductQuery({ sort, search })), getMaxPrice()]);

  return (
    <CatalogView
      key={`${sort}|${search}`}
      initial={initial}
      maxPrice={maxPrice}
      title="All Products"
      subtitle="Farm fresh picks for your family"
      crumbs={[{ label: "Shop", href: ROUTES.shop }, { label: "All Products" }]}
      initialSort={sort}
      initialQuery={search}
    />
  );
}
