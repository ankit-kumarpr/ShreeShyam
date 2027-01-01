import { cn } from "@/utils/format";

const tones = {
  green: "bg-mint text-primary ring-primary/15",
  lime: "bg-fresh-700 text-white ring-transparent",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  blue: "bg-sky-50 text-sky-800 ring-sky-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  neutral: "bg-sand text-muted-strong ring-line",
};

export default function Badge({ tone = "green", dot, className, children }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ring-1 ring-inset", tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
