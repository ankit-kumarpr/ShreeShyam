import Image from "next/image";
import { cn } from "@/utils/format";

// Decorative produce that drifts and follows the pointer via --px/--py.
export default function FloatingItem({ name, className, depth = 20, tilt = 0, delay = 0, slow, blur }) {
  return (
    <div aria-hidden className={cn("parallax pointer-events-none absolute", className)} style={{ "--depth": `${depth}px` }}>
      <Image
        src={`/images/decor/${name}.webp`}
        alt=""
        width={120}
        height={120}
        sizes="96px"
        className={cn("h-auto w-full product-shadow", slow ? "animate-float-slow" : "animate-float", blur && "opacity-80 blur-[1.5px]")}
        style={{ "--tilt": `${tilt}deg`, animationDelay: `${delay}s` }}
      />
    </div>
  );
}
