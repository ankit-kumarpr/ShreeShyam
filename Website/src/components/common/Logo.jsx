import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/constants/site";
import { ROUTES } from "@/routes/paths";
import { cn } from "@/utils/format";

// `light` places the logo on a white plate, since its dark green lettering
// disappears against the dark header and footer.
export default function Logo({ light = false, className, onClick, site = SITE }) {
  return (
    <Link href={ROUTES.home} onClick={onClick} className={cn("inline-flex shrink-0 items-center", light && "rounded-xl bg-white px-2 py-0.5", className)} aria-label={`${site.name} home`}>
      <Image src="/images/brand/logo.png" alt={site.name} width={2172} height={724} sizes="180px" loading="eager" className={light ? "h-10 w-auto sm:h-12" : "h-16 w-auto"} />
    </Link>
  );
}
