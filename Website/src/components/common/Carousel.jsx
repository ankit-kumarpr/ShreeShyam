"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/utils/format";

const arrow = "absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-primary shadow-lift transition hover:bg-primary hover:text-white sm:grid";

// Single-row slider: swipe on touch, arrows on larger screens. Size slides with `itemClassName`.
export default function Carousel({ label, itemClassName, children }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ prev: false, next: false });
  const items = Children.toArray(children);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const prev = el.scrollLeft > 4;
    const next = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.prev === prev && e.next === next ? e : { prev, next }));
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure, items.length]);

  const scroll = (dir) => {
    const el = track.current;
    const [first, second] = el.children;
    const step = second ? second.offsetLeft - first.offsetLeft : el.clientWidth;
    const perPage = Math.max(1, Math.floor((el.clientWidth + 1) / step));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * step * perPage, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="relative" role="region" aria-roledescription="carousel" aria-label={label}>
      <ul ref={track} onScroll={measure} className="no-scrollbar -mx-4 -my-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-3 sm:-mx-2 sm:scroll-px-2 sm:gap-5 sm:px-2">
        {items.map((child) => (
          <li key={child.key} className={cn("shrink-0 snap-start", itemClassName)}>{child}</li>
        ))}
      </ul>
      {edges.prev && (
        <button type="button" onClick={() => scroll(-1)} aria-label={`Previous ${label}`} className={cn(arrow, "-left-4")}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {edges.next && (
        <button type="button" onClick={() => scroll(1)} aria-label={`Next ${label}`} className={cn(arrow, "-right-4")}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}
