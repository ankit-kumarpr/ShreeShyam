import FeatureList from "@/components/common/FeatureList";
import Newsletter from "@/components/common/Newsletter";
import PromoBanners from "@/components/common/PromoBanners";
import Reveal from "@/components/common/Reveal";
import WhyChooseUs from "@/components/common/WhyChooseUs";
import OfferCard from "@/components/product/OfferCard";
import ProductSection from "@/components/product/ProductSection";
import { heroSlides } from "@/data/banners";
import { serviceHighlights } from "@/data/content";
import { ROUTES } from "@/routes/paths";
import { couponToOffer } from "@/services/couponService";
import { getCouponsResult, getProductsResult } from "@/services/server/catalog";
import { getBanners, getContent } from "@/services/server/content";
import { HOME_QUERIES } from "@/utils/catalog";
import CategorySection from "./CategorySection";
import FeaturedProducts from "./FeaturedProducts";
import HeroSlider from "./HeroSlider";
import ProductFeed from "./ProductFeed";

export default async function HomePage() {
  const [grid, featured, deals, coupons, promos, content] = await Promise.all([
    getProductsResult(HOME_QUERIES.grid),
    getProductsResult(HOME_QUERIES.featured),
    getProductsResult(HOME_QUERIES.deals),
    getCouponsResult(),
    getBanners("PROMOTION"),
    getContent(),
  ]);
  const offers = coupons.data.slice(0, 2).map(couponToOffer);

  return (
    <>
      <HeroSlider slides={heroSlides} />
      <div className="container-x relative z-10 -mt-9 sm:-mt-11">
        <FeatureList items={serviceHighlights} />
      </div>

      <CategorySection />

      <PromoBanners banners={promos} className="container-x" />

      <ProductFeed initial={grid} />

      {offers.length > 0 && (
      <section className="container-x grid gap-4 sm:gap-6 md:grid-cols-2" aria-label="Promotions">
        {offers.slice(0, 2).map((o, i) => (
          <Reveal key={o.id} delay={i * 0.1}><OfferCard offer={o} /></Reveal>
        ))}
      </section>
      )}

      <FeaturedProducts initial={featured} />

      <div className="bg-gradient-to-b from-[#fff1d6] to-cream">
        <ProductSection className="container-x section-y" eyebrow="Save more" title="Special Offers" subtitle="Today’s biggest price drops." href={ROUTES.offers} query={HOME_QUERIES.deals} initial={deals} />
      </div>

      <WhyChooseUs about={content.data.pages.about} tagline={content.data.site.tagline} />
      <Newsletter />
    </>
  );
}
