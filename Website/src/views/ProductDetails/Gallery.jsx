"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, ShoppingBasket } from "lucide-react";
import { cn } from "@/utils/format";

export default function Gallery({ images, focus, name, discount }) {
  const [active, setActive] = useState(() => Math.max(0, images.findIndex((img) => img.src === focus)));
  const touch = useRef(0);
  const many = images.length > 1;
  const go = (n) => many && setActive((n + images.length) % images.length);
  const current = images[active] || images[0];

  return (
    <div className={cn("grid content-start gap-3", many && "sm:grid-cols-[76px_1fr]")}>
      {many && (
        <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col" role="tablist" aria-label={`${name} images`}>
          {images.map((img, i) => (
            <button key={img.src} type="button" role="tab" aria-selected={i === active} aria-label={img.alt} onClick={() => setActive(i)} className={cn("relative size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white sm:size-[76px]", i === active ? "border-primary" : "border-transparent hover:border-line")}>
              <Image src={img.src} alt="" fill sizes="76px" className="object-contain" />
            </button>
          ))}
        </div>
      )}
      <div
        className="relative order-1 aspect-square overflow-hidden rounded-panel bg-white ring-1 ring-line sm:order-2"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1)); }}
      >
        {discount > 0 && <span className="absolute top-4 left-4 z-10 rounded-lg bg-fresh-700 px-2.5 py-1 text-xs font-extrabold text-white">{discount}% OFF</span>}
        {current ? (
          <Image key={current.src} src={current.src} alt={current.alt} fill preload={active === 0} sizes="(max-width: 1024px) 92vw, 600px" className="animate-fade object-contain" />
        ) : (
          <ShoppingBasket className="absolute inset-0 m-auto size-24 text-primary/30" strokeWidth={1.2} aria-hidden />
        )}
        {many && (
          <>
            <button type="button" onClick={() => go(active - 1)} aria-label="Previous image" className="absolute top-1/2 left-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 shadow-sm hover:bg-white"><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => go(active + 1)} aria-label="Next image" className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 shadow-sm hover:bg-white"><ChevronRight className="size-4" /></button>
          </>
        )}
      </div>
    </div>
  );
}
