import Image from "next/image";
import { BANNER_THEMES } from "@/constants/theme";
import { cn } from "@/utils/format";
import DiscountSeal from "./DiscountSeal";
import FloatingItem from "./FloatingItem";
import ParallaxScene from "./ParallaxScene";

// Header banner for inner pages (category, shop, offers, static pages).
export default function PageBanner({ eyebrow, title, subtitle, text, image = "/images/banners/staples.webp", theme = "green", badge, framed, children }) {
  const dark = theme === "forest";
  return (
    <ParallaxScene as="section" className={cn("relative isolate overflow-hidden", BANNER_THEMES[theme])}>
      <FloatingItem name="honey" className="-top-4 right-4 w-14 sm:w-20" tilt={12} depth={12} />
      <FloatingItem name="ghee" className="-bottom-4 -left-3 w-14 sm:w-16" tilt={-8} depth={-12} slow />
      <div className="container-x grid min-h-44 grid-cols-[1.4fr_1fr] items-center gap-2 py-8 sm:min-h-60 sm:py-10">
        <div className="relative z-10">
          {eyebrow && <p className={cn("mb-2 text-xs font-bold tracking-[0.14em] uppercase", dark ? "text-lime-300" : "text-fresh-700")}>{eyebrow}</p>}
          <h1 className={cn("text-[28px] leading-[1.1] sm:text-5xl", dark ? "text-white" : "text-forest")}>{title}</h1>
          {subtitle && <p className="mt-2 text-sm font-semibold text-ink/80 sm:mt-3 sm:text-xl">{subtitle}</p>}
          {text && <p className={cn("mt-3 hidden max-w-lg sm:block", dark ? "text-white/75" : "text-ink/70")}>{text}</p>}
          {children && <div className="mt-5">{children}</div>}
        </div>
        <div className="relative mx-auto h-36 w-full max-w-md sm:h-64">
          <div className="parallax-3d absolute inset-0">
            {framed ? (
              <div className="relative mx-auto aspect-square h-full max-w-full overflow-hidden rounded-3xl border-4 border-white shadow-lift">
                <Image src={image} alt="" fill loading="eager" sizes="(max-width: 640px) 144px, 256px" className="object-cover" />
              </div>
            ) : (
              <Image src={image} alt="" fill loading="eager" sizes="(max-width: 640px) 40vw, 440px" className="object-contain hero-shadow" />
            )}
          </div>
          {badge && <DiscountSeal {...badge} size="sm" className="absolute -top-4 -right-1 z-10 sm:top-0 sm:-right-6" />}
        </div>
      </div>
    </ParallaxScene>
  );
}
