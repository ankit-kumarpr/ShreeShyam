import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/utils/format";

const base = "grid size-10 place-items-center rounded-xl text-sm font-bold transition-colors disabled:opacity-40";

export default function Pagination({ page, total, onChange }) {
  if (total <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
      <button type="button" className={cn(base, "border border-line bg-white hover:bg-mint")} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="size-4" />
      </button>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-current={n === page ? "page" : undefined} className={cn(base, n === page ? "bg-primary text-white" : "border border-line bg-white hover:bg-mint")}>
          {n}
        </button>
      ))}
      <button type="button" className={cn(base, "border border-line bg-white hover:bg-mint")} disabled={page === total} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
