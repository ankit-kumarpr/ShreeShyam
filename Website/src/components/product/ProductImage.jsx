import Image from "next/image";
import { ShoppingBasket } from "lucide-react";
import { cn } from "@/utils/format";

// Uploaded photos fill the frame; bundled cut-out artwork keeps padding and a shadow.
export default function ProductImage({ src, alt, className, imgClassName, sizes = "96px", eager, cover }) {
  const fit = cover ? "object-cover" : src?.startsWith("/") ? "object-contain p-[10%] product-shadow" : "object-contain";
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-2xl", fit === "object-contain" ? "bg-white" : "bg-[radial-gradient(circle_at_50%_40%,#fffdf8,#f6efe1)]", className)}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} loading={eager ? "eager" : "lazy"} className={cn(fit, imgClassName)} />
      ) : (
        <ShoppingBasket className="absolute inset-0 m-auto size-1/2 text-primary/40" strokeWidth={1.5} aria-hidden />
      )}
    </div>
  );
}
