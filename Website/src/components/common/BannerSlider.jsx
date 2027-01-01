"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/utils/format";

const arrow = "absolute top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-forest shadow-soft transition hover:scale-105 hover:bg-white md:grid";

// Image banners uploaded from the admin panel. Images are never cropped, so
// text baked into them stays readable; a blurred copy fills any spare space.
export default function BannerSlider({ banners, href, label = "Promotions", ratio = "aspect-[16/7]", sizes = "(max-width: 1280px) 100vw, 1232px", priority, className }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const touch = useRef(0);
  const count = banners.length;
  const active = count ? index % count : 0;
  const go = useCallback((n) => setIndex((n + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || hover || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go(active + 1), 5000);
    return () => clearTimeout(t);
  }, [active, count, paused, hover, go]);

  if (!count) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className={cn("relative isolate overflow-hidden rounded-panel bg-sand", ratio, className)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current;
        if (count > 1 && Math.abs(dx) > 50) go(active + (dx < 0 ? 1 : -1));
      }}
    >
      {banners.map((b, i) => {
        const Slide = href ? Link : "div";
        return (
          <Slide key={b.id} {...(href && { href })} inert={i !== active} aria-hidden={i !== active} className={cn("absolute inset-0 transition-opacity duration-700", i === active ? "opacity-100" : "opacity-0")}>
            <Image src={b.image} alt="" fill sizes="128px" className="scale-110 object-cover blur-2xl" />
            <Image src={b.image} alt={`${label} ${i + 1}`} fill sizes={sizes} preload={priority && i === 0} loading={i === 0 ? "eager" : "lazy"} className="object-contain" />
          </Slide>
        );
      })}
      {count > 1 && (
        <>
          <button type="button" className={cn(arrow, "left-3")} onClick={() => go(active - 1)} aria-label="Previous slide"><ChevronLeft className="size-5" /></button>
          <button type="button" className={cn(arrow, "right-3")} onClick={() => go(active + 1)} aria-label="Next slide"><ChevronRight className="size-5" /></button>
          <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center rounded-full bg-black/35 px-2 backdrop-blur-sm">
            {banners.map((b, i) => (
              <button key={b.id} type="button" onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === active ? "true" : undefined} className="grid h-7 place-items-center px-1">
                <span className={cn("block h-2 rounded-full transition-all duration-300", i === active ? "w-6 bg-white" : "w-2 bg-white/50")} />
              </button>
            ))}
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play slideshow" : "Pause slideshow"} className="grid size-7 place-items-center text-white">
              {paused ? <Play className="size-3" /> : <Pause className="size-3" />}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
