import { getStockStatus } from "@/utils/pricing";
import { cn } from "@/utils/format";

const colors = { in: "text-fresh-700", low: "text-amber-700", out: "text-red-600", unknown: "text-muted-strong" };

export default function StockIndicator({ stock, availability, className }) {
  const { id, label } = getStockStatus(stock, availability);
  if (!label) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", colors[id], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}
