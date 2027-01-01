import { Star } from "lucide-react";
import { cn } from "@/utils/format";

export default function Rating({ value, className = "size-4" }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`Rated ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(className, i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-line text-line")} aria-hidden />
      ))}
    </span>
  );
}
