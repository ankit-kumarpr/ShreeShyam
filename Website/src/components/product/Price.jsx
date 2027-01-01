import { cn, formatPrice } from "@/utils/format";

const sizes = { sm: ["text-base", "text-xs"], md: ["text-lg", "text-sm"], lg: ["text-3xl", "text-lg"] };

export default function Price({ price, mrp, unit, size = "md", className }) {
  const [main, sub] = sizes[size];
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-1.5", className)}>
      <span className={cn("font-extrabold tracking-tight", main)}>{formatPrice(price)}</span>
      {unit && <span className={cn("text-muted-strong", sub)}>/ {unit}</span>}
      {mrp > price && <del className={cn("text-muted", sub)}><span className="sr-only">Original price </span>{formatPrice(mrp)}</del>}
    </div>
  );
}
