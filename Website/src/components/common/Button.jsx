import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/utils/format";

const variants = {
  primary: "bg-primary text-white shadow-btn hover:bg-primary-600",
  dark: "bg-forest text-white shadow-btn hover:bg-primary",
  outline: "border border-primary/25 bg-white text-primary hover:border-primary hover:bg-mint",
  soft: "bg-mint text-primary hover:bg-[#d8f5e3]",
  light: "bg-white text-forest shadow-soft hover:bg-cream",
  ghost: "text-primary hover:bg-mint",
  danger: "bg-red-600 text-white hover:bg-red-700",
  "danger-ghost": "text-red-600 hover:bg-red-50",
};

const sizes = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-7 text-[15px] gap-2",
  icon: "h-10 w-10",
};

export function buttonClass({ variant = "primary", size = "md", pill = false, block = false, className } = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center font-bold whitespace-nowrap transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    pill ? "rounded-full" : "rounded-xl",
    block && "w-full",
    className,
  );
}

export default function Button({ href, variant, size, pill, block, loading, className, children, type = "button", disabled, ...props }) {
  const classes = buttonClass({ variant, size, pill, block, className });
  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
