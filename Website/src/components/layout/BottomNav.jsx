"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BadgePercent, Heart, House, ShoppingCart, Store } from "lucide-react";
import { ROUTES } from "@/routes/paths";
import { cn } from "@/utils/format";
import CountBadge from "./CountBadge";
import { isActive } from "./NavLinks";

const items = [
  { label: "Home", href: ROUTES.home, Icon: House },
  { label: "Shop", href: ROUTES.shop, Icon: Store },
  { label: "Offers", href: ROUTES.offers, Icon: BadgePercent },
  { label: "Wishlist", href: ROUTES.wishlist, Icon: Heart, badge: "wishlist" },
  { label: "Cart", href: ROUTES.cart, Icon: ShoppingCart, badge: "cart" },
];

function Bar({ path = "" }) {
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_-12px_rgb(7_59_37/0.3)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {items.map(({ label, href, Icon, badge }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-bold", active ? "text-primary" : "text-muted-strong")}>
                <span className={cn("relative grid h-8 w-12 place-items-center rounded-full transition-colors [&_.ring-forest]:ring-white", active && "bg-mint")}>
                  <Icon className="size-5" aria-hidden />
                  {badge && <CountBadge type={badge} />}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ActiveBar() {
  return <Bar path={usePathname()} />;
}

export default function BottomNav() {
  return (
    <Suspense fallback={<Bar />}>
      <ActiveBar />
    </Suspense>
  );
}
