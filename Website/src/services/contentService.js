import { ENDPOINTS } from "@/constants/api";
import { SITE } from "@/constants/site";
import { toImageSrc } from "@/utils/image";
import { get } from "./api/client";

export const toBanners = (list = [], width = 1600) =>
  list.map((b) => ({ id: b._id, image: toImageSrc(b.image, width) })).filter((b) => b.image);

export const fetchBanners = (type) => get(ENDPOINTS.banners, { params: { type } }).then((r) => toBanners(r.data, 1200));

export const phoneHref = (phone) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export function toSite({ company = {}, pages = {} } = {}) {
  const help = pages.help || {};
  const hasAddress = Boolean(company.addressLine1 || company.city);
  return {
    name: company.companyName || SITE.name,
    tagline: company.tagline || SITE.tagline,
    phone: help.supportPhone || company.phone || "",
    alternatePhone: company.alternatePhone || "",
    email: help.supportEmail || company.email || "",
    address: hasAddress ? company.formattedAddress : "",
    hours: help.supportHours || "",
  };
}

// Company profile, FAQs and every content page in one request.
export async function fetchContent() {
  const { data } = await get(ENDPOINTS.content);
  return {
    site: toSite(data),
    faqs: (data.faqs || []).map((f) => ({ id: f.id, q: f.question, a: f.answer })),
    pages: data.pages || {},
  };
}
