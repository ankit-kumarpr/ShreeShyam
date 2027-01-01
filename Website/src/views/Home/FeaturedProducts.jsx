"use client";

import { useMemo, useState } from "react";
import SectionHeader from "@/components/common/SectionHeader";
import Tabs from "@/components/common/Tabs";
import ProductGrid from "@/components/product/ProductGrid";
import { useCategoryLink } from "@/components/providers/CategoriesProvider";
import { useProductList } from "@/hooks/useProducts";
import { HOME_QUERIES } from "@/utils/catalog";

export default function FeaturedProducts({ initial }) {
  const [tab, setTab] = useState("all");
  const { products } = useProductList(HOME_QUERIES.featured, initial);
  const href = useCategoryLink(tab);

  const tabs = useMemo(() => {
    const categories = new Map(products.map((p) => [p.categoryId, p.categoryName]));
    return [{ id: "all", label: "All" }, ...[...categories].map(([id, label]) => ({ id, label }))];
  }, [products]);
  const list = useMemo(() => (tab === "all" ? products : products.filter((p) => p.categoryId === tab)), [products, tab]);

  if (!products.length) return null;
  return (
    <section className="container-x section-y">
      <SectionHeader eyebrow="Handpicked for you" title="Featured Products" href={href} />
      {tabs.length > 2 && <Tabs tabs={tabs} value={tab} onChange={setTab} label="Filter featured products" className="mb-6" />}
      <div key={tab} className="animate-fade">
        <ProductGrid products={list} layout="rail" label="featured products" />
      </div>
    </section>
  );
}
