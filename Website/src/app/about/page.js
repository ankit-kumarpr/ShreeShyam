import Image from "next/image";
import { Award, Eye, Target } from "lucide-react";
import Button from "@/components/common/Button";
import ContentUnavailable from "@/components/common/ContentUnavailable";
import PageBanner from "@/components/common/PageBanner";
import Reveal from "@/components/common/Reveal";
import RichText from "@/components/common/RichText";
import { ROUTES } from "@/routes/paths";
import { getContent, pageMetadata } from "@/services/server/content";

export const generateMetadata = () => pageMetadata("about", "About Us");

export default async function Page() {
  const { pages, site } = (await getContent()).data;
  const page = pages.about;
  const pillars = page
    ? [[Target, "Our Mission", page.mission], [Eye, "Our Vision", page.vision], [Award, "Why Choose Us", page.whyChoose]].filter((p) => p[2])
    : [];

  return (
    <>
      <PageBanner eyebrow="About us" title={page?.title || "About Us"} subtitle={page?.tagline} theme="green" />
      {!page ? (
        <div className="container-x section-y"><ContentUnavailable /></div>
      ) : (
        <>
          <section className="container-x section-y grid items-center gap-10 lg:grid-cols-2">
            <Reveal>
              <h2 className="text-3xl sm:text-4xl">{site.name}</h2>
              <RichText text={page.body} className="mt-4 text-lg" />
              <Button href={ROUTES.shop} size="lg" className="mt-8">Start Shopping</Button>
            </Reveal>
            <Reveal delay={0.1} className="relative h-72 overflow-hidden rounded-panel bg-hero-cream sm:h-96">
              <Image src="/images/banners/kitchen.webp" alt="" fill sizes="(max-width: 1024px) 90vw, 560px" className="object-contain p-8 hero-shadow" />
            </Reveal>
          </section>
          {pillars.length > 0 && (
            <section className="bg-white">
              <div className="container-x section-y grid gap-5 md:grid-cols-3">
                {pillars.map(([Icon, title, text], i) => (
                  <Reveal key={title} delay={i * 0.08} className="card p-6">
                    <span className="grid size-12 place-items-center rounded-2xl bg-mint text-primary"><Icon className="size-6" aria-hidden /></span>
                    <h2 className="mt-4 text-xl">{title}</h2>
                    <p className="mt-2 leading-relaxed whitespace-pre-line text-muted-strong">{text}</p>
                  </Reveal>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
