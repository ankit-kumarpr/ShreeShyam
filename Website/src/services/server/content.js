import { cache } from "react";
import { CACHE_TAGS } from "@/constants/api";
import { fetchBanners, fetchContent, toSite } from "@/services/contentService";
import { cachedResult } from "./cache";

async function loadContent() {
  "use cache";
  return cachedResult(CACHE_TAGS.content, fetchContent, { fallback: { site: toSite(), faqs: [], pages: {} } });
}

export const getContent = cache(loadContent);

export async function getBanners(type) {
  "use cache";
  const { data } = await cachedResult(CACHE_TAGS.banners, () => fetchBanners(type), { fallback: [] });
  return data;
}

export async function pageMetadata(slug, fallbackTitle) {
  const page = (await getContent()).data.pages[slug];
  return { title: page?.title || fallbackTitle, description: (page?.tagline || page?.body || "").replace(/^#+\s*/gm, "").slice(0, 160) || undefined };
}
