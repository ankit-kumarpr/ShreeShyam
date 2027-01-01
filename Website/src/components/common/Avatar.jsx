import Image from "next/image";
import { toImageSrc } from "@/utils/image";
import { cn } from "@/utils/format";

export default function Avatar({ user, size = 48, className }) {
  const src = toImageSrc(user?.avatar, size * 2);
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.4 }} className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-fresh to-primary font-extrabold text-white", className)} aria-hidden>
      {src ? <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" /> : user?.name?.[0]?.toUpperCase()}
    </span>
  );
}
