import Image from "next/image";
import { ArrowRight } from "lucide-react";
import Button from "@/components/common/Button";
import { BANNER_THEMES } from "@/constants/theme";
import { cn } from "@/utils/format";

export default function OfferCard({ offer }) {
  return (
    <article className={cn("group relative isolate flex min-h-52 overflow-hidden rounded-panel p-5 sm:min-h-60 sm:p-7", BANNER_THEMES[offer.theme])}>
      <div className="relative z-10 flex w-[58%] flex-col items-start">
        <h3 className="text-2xl leading-tight text-forest sm:text-3xl">{offer.headline}</h3>
        <p className="mt-1 text-base leading-snug font-bold text-ink/85 sm:text-lg">{offer.title}</p>
        <p className="mt-1.5 text-[13px] text-ink/70 sm:text-sm">{offer.text}</p>
        <div className="mt-auto pt-4">
          <Button href={offer.href} variant="dark" size="sm" pill>{offer.cta} <ArrowRight className="size-4" aria-hidden /></Button>
        </div>
      </div>
      <div className="absolute inset-y-4 -right-4 w-[50%] transition-transform duration-500 ease-out group-hover:-rotate-3 group-hover:scale-105 sm:right-2 sm:w-[44%]">
        <Image src={offer.image} alt="" fill sizes="(max-width: 768px) 50vw, 280px" className="object-contain hero-shadow" />
      </div>
    </article>
  );
}
