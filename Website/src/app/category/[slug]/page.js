import { Suspense } from "react";
import { notFound } from "next/navigation";
import BannerSlider from "@/components/common/BannerSlider";
import PageBanner from "@/components/common/PageBanner";
import PageSkeleton from "@/components/common/Skeleton";
import CatalogView from "@/views/Shop/CatalogView";
import { ROUTES } from "@/routes/paths";
import { getCategoriesResult, getCategoryBySlug, getMaxPrice, getProductsResult } from "@/services/server/catalog";
import { defaultFilters, toProductQuery } from "@/utils/catalog";

// Cache Components needs at least one param; this one just renders not-found.
const PLACEHOLDER = "__placeholder__";

export async function generateStaticParams() {
  const { data } = await getCategoriesResult();
  return data.length ? data.map((c) => ({ slug: c.slug })) : [{ slug: PLACEHOLDER }];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { data } = await getCategoriesResult();
  const category = data.find((c) => c.slug === slug);
  return category ? { title: category.name, description: category.description || undefined } : {};
}

export default function Page({ params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CategoryPage params={params} />
    </Suspense>
  );
}

async function CategoryPage({ params }) {
  const { slug } = await params;
  if (slug === PLACEHOLDER) notFound();
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const [initial, maxPrice] = await Promise.all([
    getProductsResult(toProductQuery({ filters: defaultFilters(category.id) })),
    getMaxPrice(category.id),
  ]);

  return (
    <CatalogView
      key={category.id}
      initial={initial}
      maxPrice={maxPrice}
      lockedCategory={category.id}
      title={category.name}
      subtitle={category.description}
      crumbs={[{ label: "Shop", href: ROUTES.shop }, { label: category.name }]}
      banner={category.banners.length ? (
        <div className="container-x pt-4 sm:pt-6">
          <BannerSlider banners={category.banners} label={`${category.name} banner`} ratio="aspect-[5/2] lg:aspect-[3/1]" priority />
        </div>
      ) : (
        <PageBanner
          eyebrow="Shop by Category"
          title={category.name}
          subtitle={category.description}
          image={category.image || undefined}
          framed={Boolean(category.image)}
          theme={category.theme}
        />
      )}
    />
  );
}
