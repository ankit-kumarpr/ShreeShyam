"use client";

import { cn } from "@/utils/format";

export default function Tabs({ tabs, value, onChange, variant = "pill", label, className }) {
  const pill = variant === "pill";
  return (
    <div role="tablist" aria-label={label} className={cn("no-scrollbar flex overflow-x-auto", pill ? "gap-2 p-0.5" : "gap-6 border-b border-line", className)}>
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              "shrink-0 text-sm font-bold whitespace-nowrap transition-colors",
              pill
                ? cn("h-10 rounded-full px-5", active ? "bg-primary text-white shadow-btn" : "border border-line bg-white text-ink hover:border-primary/40")
                : cn("-mb-px border-b-2 py-3", active ? "border-primary text-primary" : "border-transparent text-muted-strong hover:text-ink"),
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
