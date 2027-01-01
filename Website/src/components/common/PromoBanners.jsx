import Image from "next/image";
import Link from "next/link";
import { ROUTES } from "@/routes/paths";
import { cn } from "@/utils/format";
import BannerSlider from "./BannerSlider";

// Two promotions sit side by side; any other count becomes a slider.
export default function PromoBanners({ banners, className }) {
  if (!banners.length) return null;
  if (banners.length !== 2) {
    return <BannerSlider banners={banners} href={ROUTES.offers} label="Special offers" ratio="aspect-[2/1] lg:aspect-[5/2]" className={className} />;
  }
  return (
    <section aria-label="Special offers" className={cn("grid gap-4 sm:grid-cols-2 sm:gap-6", className)}>
      {banners.map((b, i) => (
        <Link key={b.id} href={ROUTES.offers} className="group relative block aspect-[2/1] overflow-hidden rounded-panel bg-sand">
          <Image src={b.image} alt={`Special offer ${i + 1}`} fill sizes="(max-width: 640px) 100vw, 600px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        </Link>
      ))}
    </section>
  );
}
