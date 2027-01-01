import { Suspense } from "react";
import { notFound } from "next/navigation";
import PageSkeleton from "@/components/common/Skeleton";
import ProductDetails from "@/views/ProductDetails";
import { getProductResult, getProductsResult, getRelatedProducts } from "@/services/server/catalog";
import { getBanners } from "@/services/server/content";
import { productIdFromPath, productPath } from "@/utils/catalog";

// Prerender the first products; the rest render on demand and are then cached.
export async function generateStaticParams() {
  const { data } = await getProductsResult({ limit: 20 });
  return data?.items.length ? data.items.map((p) => ({ slug: productPath(p) })) : [{ slug: "__placeholder__" }];
}

const load = async (params) => {
  const id = productIdFromPath((await params).slug);
  return id ? getProductResult(id) : { data: null, error: null };
};

export async function generateMetadata({ params }) {
  const { data: product } = await load(params);
  return product ? { title: product.name, description: product.summary || product.description || undefined } : {};
}

export default function Page({ params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductPage params={params} />
    </Suspense>
  );
}

async function ProductPage({ params }) {
  const { data: product, error } = await load(params);
  if (error) throw new Error(error);
  if (!product) notFound();
  const [related, banners] = await Promise.all([getRelatedProducts(product), getBanners("PROMOTION")]);
  return <ProductDetails key={product.id} product={product} related={related} banners={banners} />;
}
