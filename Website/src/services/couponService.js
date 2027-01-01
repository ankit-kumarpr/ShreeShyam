import { ENDPOINTS, PRODUCT_TTL_MS } from "@/constants/api";
import { ROUTES } from "@/routes/paths";
import { formatPrice } from "@/utils/format";
import { get } from "./api/client";
import { customerApi } from "./api/customerClient";

export const fetchPublicCoupons = () => get(ENDPOINTS.coupons.public, { ttl: PRODUCT_TTL_MS }).then((r) => r.data || []);
export const fetchMyCoupons = () => customerApi.get(ENDPOINTS.coupons.mine);

export const couponHeadline = (c) =>
  c.discountType === "PERCENT" ? `${c.discountValue}% OFF` : `${formatPrice(c.discountValue)} OFF`;

const looks = [
  { image: "/images/banners/staples.webp", theme: "green" },
  { image: "/images/banners/chai.webp", theme: "peach" },
  { image: "/images/banners/kitchen.webp", theme: "sun" },
  { image: "/images/banners/staples.webp", theme: "cream" },
];

export const couponToOffer = (c, i) => ({
  id: c.id,
  headline: couponHeadline(c),
  title: c.minOrderAmount ? `On orders above ${formatPrice(c.minOrderAmount)}` : c.title,
  text: `Use code ${c.code} at checkout.`,
  href: ROUTES.shop,
  cta: "Shop Now",
  ...looks[i % looks.length],
});
