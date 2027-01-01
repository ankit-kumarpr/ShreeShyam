import { Suspense } from "react";
import PageSkeleton from "@/components/common/Skeleton";
import SearchPage from "@/views/Search";
import { getProductsResult } from "@/services/server/catalog";
import { toProductQuery } from "@/utils/catalog";

export const metadata = { title: "Search" };

export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({ searchParams }) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const initial = query ? await getProductsResult(toProductQuery({ search: query })) : undefined;
  return <SearchPage key={query} query={query} initial={initial} />;
}
