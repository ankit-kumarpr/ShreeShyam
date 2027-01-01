"use client";

import Carousel from "@/components/common/Carousel";
import ErrorState from "@/components/common/ErrorState";
import SectionHeader from "@/components/common/SectionHeader";
import CategoryCard from "@/components/product/CategoryCard";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { ROUTES } from "@/routes/paths";

export default function CategorySection() {
  const { categories, error, retry, retrying } = useCategories();
  if (!error && !categories.length) return null;

  return (
    <section className="container-x section-y">
      <SectionHeader eyebrow="Explore aisles" title="Shop by Category" href={ROUTES.shop} />
      {error ? (
        <ErrorState title="Couldn't load categories" message={error} onRetry={retry} retrying={retrying} />
      ) : (
        <Carousel label="categories" itemClassName="w-36 sm:w-[calc((100%-40px)/3)] md:w-[calc((100%-60px)/4)] lg:w-[calc((100%-80px)/5)]">
          {categories.map((c) => <CategoryCard key={c.id} category={c} />)}
        </Carousel>
      )}
    </section>
  );
}
