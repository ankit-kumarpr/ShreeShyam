import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/utils/format";

export default function SectionHeader({ eyebrow, title, subtitle, href, linkLabel = "View All", action, center, className }) {
  return (
    <div className={cn("mb-6 flex gap-4 sm:mb-8", center ? "flex-col items-center text-center" : "items-end justify-between", className)}>
      <div className={cn("min-w-0", center && "max-w-xl")}>
        {eyebrow && <p className="mb-1.5 text-xs font-bold tracking-[0.14em] text-fresh-700 uppercase">{eyebrow}</p>}
        <h2 className="text-[22px] leading-tight sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-2 text-sm text-muted-strong sm:text-base">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1.5 py-1 text-sm font-bold text-primary hover:text-fresh-700">
          {linkLabel}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
      {action}
    </div>
  );
}
