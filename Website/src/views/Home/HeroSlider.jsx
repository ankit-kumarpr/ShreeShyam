"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, Leaf, Pause, Play } from "lucide-react";
import Button from "@/components/common/Button";
import DiscountSeal from "@/components/common/DiscountSeal";
import FloatingItem from "@/components/common/FloatingItem";
import ParallaxScene from "@/components/common/ParallaxScene";
import { BANNER_THEMES } from "@/constants/theme";
import { cn } from "@/utils/format";

const spots = [
  { className: "left-[2%] top-[8%] w-12 sm:w-20", depth: 40, tilt: -12 },
  { className: "right-[4%] top-[2%] w-12 sm:w-20", depth: -30, tilt: 40, delay: -2, slow: true },
  { className: "left-[8%] bottom-[6%] w-10 sm:w-16", depth: 55, tilt: 10, delay: -3 },
  { className: "left-[38%] -top-[2%] w-9 sm:w-14", depth: -45, tilt: 20, delay: -1, blur: true },
];

const arrow = "absolute top-1/2 z-20 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/70 text-forest shadow-soft backdrop-blur transition hover:scale-105 hover:bg-white md:grid";

export default function HeroSlider({ slides }) {
  const [index, setIndex] = useState(0);
  const [changed, setChanged] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const touch = useRef(null);

  const go = useCallback((n) => {
    setChanged(true);
    setIndex((n + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (paused || hover || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go(index + 1), 6500);
    return () => clearTimeout(t);
  }, [index, paused, hover, go]);

  const s = slides[index];

  return (
    <ParallaxScene
      as="section"
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      className={cn("relative isolate overflow-hidden", BANNER_THEMES[s.theme])}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touch.current ?? 0);
        if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <svg aria-hidden viewBox="0 0 1440 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 -z-10 h-32 w-full text-white/35 sm:h-44">
        <path fill="currentColor" d="M0 120C240 40 420 60 640 110s420 60 800-50v140H0Z" />
      </svg>

      <div key={s.id} className="container-x grid items-center gap-4 pt-8 pb-20 sm:pt-12 md:min-h-[520px] md:grid-cols-2 md:gap-8 md:pb-24 lg:min-h-[560px]">
        <div className={cn("relative z-10 lg:pl-10", changed && "animate-rise")}>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-xs font-bold text-primary shadow-sm backdrop-blur">
            <Leaf className="size-3.5 text-fresh" aria-hidden /> {s.eyebrow}
          </span>
          <h1 className="mt-4 max-w-xl text-[38px] leading-[1.05] tracking-[-0.035em] text-forest sm:text-6xl lg:text-[64px]">{s.title}</h1>
          <p className="mt-3 text-lg font-semibold text-ink/85 sm:text-2xl">{s.subtitle}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/70 sm:text-base">{s.text}</p>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
            <Button href={s.cta.href} size="lg" pill>{s.cta.label} <ArrowRight className="size-4" aria-hidden /></Button>
            <Button href={s.secondary.href} size="lg" pill variant="light">{s.secondary.label}</Button>
          </div>
        </div>

        <div className={cn("relative mx-auto aspect-[5/4] w-full max-w-[340px] sm:max-w-md md:max-w-xl", changed && "animate-pop")}>
          <div aria-hidden className="parallax absolute inset-[8%] rounded-full bg-white/50 blur-2xl" style={{ "--depth": "-20px" }} />
          <div aria-hidden className="absolute inset-x-[18%] bottom-[2%] h-8 rounded-[50%] bg-forest/25 blur-xl" />
          <div className="parallax-3d absolute inset-[4%]">
            <Image src={s.image} alt={s.alt} fill preload={index === 0 && !changed} loading="eager" fetchPriority="high" sizes="(max-width: 640px) 320px, (max-width: 1024px) 440px, 560px" className="animate-float-slow object-contain hero-shadow" />
          </div>
          {s.floaters.map((f, i) => <FloatingItem key={f} name={f} {...spots[i]} />)}
          <div className="parallax absolute right-0 bottom-[12%] z-10" style={{ "--depth": "30px" }}>
            <DiscountSeal {...s.badge} size="lg" />
          </div>
        </div>
      </div>

      <button type="button" className={cn(arrow, "left-4")} onClick={() => go(index - 1)} aria-label="Previous slide"><ChevronLeft className="size-5" /></button>
      <button type="button" className={cn(arrow, "right-4")} onClick={() => go(index + 1)} aria-label="Next slide"><ChevronRight className="size-5" /></button>

      <div className="absolute inset-x-0 bottom-11 z-20 flex items-center justify-center gap-1 sm:bottom-14">
        {slides.map((sl, i) => (
          <button key={sl.id} type="button" onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === index ? "true" : undefined} className="grid h-8 place-items-center px-1">
            <span className={cn("block h-2 rounded-full transition-all duration-300", i === index ? "w-7 bg-primary" : "w-2 bg-primary/30")} />
          </button>
        ))}
        <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play slideshow" : "Pause slideshow"} className="ml-1 grid size-8 place-items-center rounded-full text-primary hover:bg-white/60">
          {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        </button>
      </div>
    </ParallaxScene>
  );
}
