import { cn } from "@/utils/format";

const sizes = {
  sm: "size-20 text-2xl sm:size-24 sm:text-3xl",
  md: "size-24 text-3xl sm:size-32 sm:text-[40px]",
  lg: "size-24 text-3xl sm:size-32 sm:text-[40px] lg:size-36 lg:text-5xl",
};

export default function DiscountSeal({ top, value, bottom, size = "md", className }) {
  return (
    <div className={cn("grid shrink-0 -rotate-12 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#2f8a45,#14532d_55%,#073b25)] text-center text-white uppercase shadow-[0_14px_24px_-10px_rgb(7_59_37/0.7),inset_0_-6px_12px_rgb(0_0_0/0.25),inset_0_3px_6px_rgb(255_255_255/0.25)] ring-4 ring-white/60", sizes[size], className)}>
      <div className="leading-none font-extrabold">
        <span className="block text-[10px] tracking-wider sm:text-xs">{top}</span>
        <span className="my-0.5 block tracking-tighter">{value}</span>
        <span className="block text-[11px] tracking-wider sm:text-sm">{bottom}</span>
      </div>
    </div>
  );
}
