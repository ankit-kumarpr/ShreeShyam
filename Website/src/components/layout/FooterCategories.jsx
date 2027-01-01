"use client";

import Link from "next/link";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { ROUTES } from "@/routes/paths";

const LIMIT = 6;

export default function FooterCategories() {
  const { categories } = useCategories();
  const links = categories.slice(0, LIMIT).map((c) => ({ label: c.name, href: ROUTES.category(c.slug) }));
  if (!links.length || categories.length > LIMIT) links.push({ label: "View All Products", href: ROUTES.shop });

  return links.map((l) => (
    <li key={l.href}><Link href={l.href} className="transition-colors hover:text-lime-300">{l.label}</Link></li>
  ));
}
