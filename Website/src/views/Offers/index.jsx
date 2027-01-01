"use client";

import { Copy, Ticket } from "lucide-react";
import ErrorState from "@/components/common/ErrorState";
import PageBanner from "@/components/common/PageBanner";
import SectionHeader from "@/components/common/SectionHeader";
import PromoBanners from "@/components/common/PromoBanners";
import OfferCard from "@/components/product/OfferCard";
import ProductSection from "@/components/product/ProductSection";
import { offersHero } from "@/data/banners";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/routes/paths";
import { couponHeadline, couponToOffer, fetchPublicCoupons } from "@/services/couponService";
import { DEALS_QUERY } from "@/utils/catalog";
import { copyText } from "@/utils/clipboard";
import { formatDay, formatPrice } from "@/utils/format";

export default function OffersPage({ deals, coupons: initial, banners }) {
  const { data, error, loading, retry } = useApi("coupons", fetchPublicCoupons, initial.error ? undefined : initial.data);
  const coupons = data || [];

  return (
    <>
      <PageBanner eyebrow={offersHero.eyebrow} title={offersHero.title} subtitle={offersHero.subtitle} image={offersHero.image} theme="cream" />
      <div id="deals" className="container-x scroll-mt-28 py-8 sm:py-10">
        <PromoBanners banners={banners} className="mb-12" />
        {coupons.length > 0 && !banners.length && (
          <div className="mb-12 grid gap-4 sm:gap-6 md:grid-cols-2">
            {coupons.slice(0, 4).map((c, i) => <OfferCard key={c.id} offer={couponToOffer(c, i)} />)}
          </div>
        )}

        {(coupons.length > 0 || error || loading) && (
          <section className="mb-12">
            <SectionHeader title="Available Coupons" subtitle="Copy a code and apply it at checkout." />
            {error ? <ErrorState title="Couldn't load coupons" message={error} onRetry={retry} />
              : loading ? <div className="skeleton h-48" />
              : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {coupons.map((c) => (
                    <li key={c.id} className="card flex flex-col p-5">
                      <div className="flex items-center justify-between gap-2">
                        <Ticket className="size-7 text-primary" aria-hidden />
                        <span className="rounded-lg bg-mint px-2 py-1 text-xs font-extrabold text-primary">{couponHeadline(c)}</span>
                      </div>
                      <p className="mt-3 font-extrabold">{c.title}</p>
                      <p className="mt-1 text-sm text-muted-strong">{c.description || (c.minOrderAmount ? `On orders above ${formatPrice(c.minOrderAmount)}` : "")}</p>
                      {c.endDate && <p className="mt-2 text-xs text-muted-strong">Valid till {formatDay(c.endDate)}</p>}
                      <div className="mt-auto pt-4">
                        <button type="button" onClick={() => copyText(c.code)} aria-label={`Copy code ${c.code}`} className="flex w-full items-center justify-between rounded-xl border border-dashed border-primary/40 bg-mint px-3 py-2 text-sm font-extrabold text-primary">
                          {c.code} <Copy className="size-4" aria-hidden />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
          </section>
        )}

        <ProductSection title="Deal Products" subtitle="Save on today's biggest discounts." href={`${ROUTES.shop}?sort=discount`} query={DEALS_QUERY} initial={deals} layout="default" />
      </div>
    </>
  );
}
