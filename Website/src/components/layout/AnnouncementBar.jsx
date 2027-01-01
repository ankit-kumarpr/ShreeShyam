"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Phone, Sparkles, X } from "lucide-react";
import { announcements } from "@/data/banners";
import { phoneHref } from "@/services/contentService";

export default function AnnouncementBar({ phone }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % announcements.length), 4500);
    return () => clearInterval(t);
  }, []);

  if (!open) return null;
  const item = announcements[index];

  return (
    <div className="bg-[#042a1a] text-[12px] text-white/90 sm:text-[13px]">
      <div className="container-x flex h-9 items-center gap-3">
        {phone && (
          <a href={phoneHref(phone)} className="hidden items-center gap-1.5 hover:text-white lg:flex">
          <Phone className="size-3.5" aria-hidden /> {phone}
          </a>
        )}
        <Link key={index} href={item.href} className="flex min-w-0 flex-1 animate-fade items-center justify-center gap-2 font-medium hover:text-lime-200">
          <Sparkles className="size-3.5 shrink-0 text-sun" aria-hidden />
          <span className="truncate">{item.text}</span>
        </Link>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close announcement" className="-mr-2 grid size-8 place-items-center rounded-full hover:bg-white/10">
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
