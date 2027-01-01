"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/utils/format";

export default function Accordion({ items }) {
  const [open, setOpen] = useState(0);
  const id = useId();
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const expanded = open === i;
        return (
          <div key={item.id || item.q} className={cn("rounded-2xl border bg-white transition-colors", expanded ? "border-primary/30 shadow-soft" : "border-line")}>
            <h3 className="tracking-normal">
              <button type="button" aria-expanded={expanded} aria-controls={`${id}-${i}`} onClick={() => setOpen(expanded ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-bold">
                {item.q}
                <ChevronDown className={cn("size-5 shrink-0 text-primary transition-transform duration-300", expanded && "rotate-180")} aria-hidden />
              </button>
            </h3>
            <div id={`${id}-${i}`} inert={!expanded} className={cn("grid transition-[grid-template-rows] duration-300", expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-sm whitespace-pre-line leading-relaxed text-muted-strong">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
