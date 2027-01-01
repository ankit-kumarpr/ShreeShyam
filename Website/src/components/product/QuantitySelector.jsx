"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/utils/format";

export default function QuantitySelector({ value, onChange, min = 1, max = 10, label = "item", variant = "outline", size = "md", className }) {
  const solid = variant === "solid";
  const btn = cn("grid shrink-0 place-items-center transition-colors disabled:opacity-35", size === "sm" ? "size-9" : "size-10", solid ? "hover:bg-white/15 rounded-full" : "hover:bg-mint rounded-lg");
  return (
    <div role="group" aria-label={`Quantity for ${label}`} className={cn("inline-flex items-center justify-between", solid ? "rounded-full bg-primary text-white shadow-btn" : "rounded-xl border border-[#e2dccf] bg-white", className)}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Decrease quantity of ${label}`}>
        <Minus className="size-4" />
      </button>
      <span key={value} aria-live="polite" className="min-w-6 animate-bump text-center text-sm font-bold tabular-nums">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Increase quantity of ${label}`}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}
