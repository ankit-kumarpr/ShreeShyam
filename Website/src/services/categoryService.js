import { CATALOG_PLATFORM, ENDPOINTS } from "@/constants/api";
import { CATEGORY_THEMES } from "@/constants/theme";
import { toImageSrc } from "@/utils/image";
import { get } from "./api/client";
import { toBanners } from "./contentService";

const toCategory = (raw, index) => ({
  id: raw._id,
  slug: raw.slug,
  name: raw.name,
  description: raw.description || "",
  image: toImageSrc(raw.image),
  banners: toBanners(raw.banners, 1200),
  productCount: raw.productCount || 0,
  subcategories: (raw.subCategories || []).map((sub) => ({ id: sub._id, slug: sub.slug, name: sub.name })),
  ...CATEGORY_THEMES[index % CATEGORY_THEMES.length],
});

// One request returns every category with its subcategories and product count.
export async function fetchCategories(config) {
  const { data } = await get(ENDPOINTS.categories, { params: { platform: CATALOG_PLATFORM }, ...config });
  return (data || []).map(toCategory);
}
