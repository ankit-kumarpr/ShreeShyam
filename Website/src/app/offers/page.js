import OffersPage from "@/views/Offers";
import { getCouponsResult, getProductsResult } from "@/services/server/catalog";
import { getBanners } from "@/services/server/content";
import { DEALS_QUERY } from "@/utils/catalog";

export const metadata = { title: "Offers", description: "Special offers and coupons on groceries." };

export default async function Page() {
  const [deals, coupons, banners] = await Promise.all([getProductsResult(DEALS_QUERY), getCouponsResult(), getBanners("PROMOTION")]);
  return <OffersPage deals={deals} coupons={coupons} banners={banners} />;
}
