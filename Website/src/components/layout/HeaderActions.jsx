"use client";

import Link from "next/link";
import { Heart, ShoppingCart, UserRound } from "lucide-react";
import Avatar from "@/components/common/Avatar";
import { ROUTES } from "@/routes/paths";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import CountBadge from "./CountBadge";

const item = "group flex items-center gap-2 rounded-xl p-1.5 text-white transition-colors hover:bg-white/10 xl:px-2.5";

function Action({ href, label, Icon, icon, badge }) {
  return (
    <Link href={href} aria-label={label} className={item}>
      <span className="relative grid size-8 place-items-center">
        {icon || <Icon className="size-[22px]" strokeWidth={1.9} aria-hidden />}
        {badge}
      </span>
      <span className="hidden max-w-24 truncate text-sm font-semibold xl:block">{label}</span>
    </Link>
  );
}

export default function HeaderActions() {
  const user = useAuthStore((s) => s.user);
  const pending = useAuthStore((s) => Boolean(s.pendingSetup));
  const pulse = useUiStore((s) => s.cartPulse);

  return (
    <div className="flex items-center gap-0.5 sm:gap-1">
      <Action
        href={user || pending ? ROUTES.account : ROUTES.login}
        label={user ? `Hi, ${user.name.split(" ")[0]}` : "Account"}
        Icon={UserRound}
        icon={user && <Avatar user={user} size={30} className="ring-2 ring-white/30" />}
      />
      <div className="hidden sm:block"><Action href={ROUTES.wishlist} label="Wishlist" Icon={Heart} badge={<CountBadge type="wishlist" />} /></div>
      <Link href={ROUTES.cart} aria-label="Cart" className={item}>
        <span key={pulse} className={`relative grid size-8 place-items-center ${pulse ? "animate-bump" : ""}`}>
          <ShoppingCart className="size-[22px]" strokeWidth={1.9} aria-hidden />
          <CountBadge type="cart" />
        </span>
        <span className="hidden text-sm font-semibold xl:block">Cart</span>
      </Link>
    </div>
  );
}
