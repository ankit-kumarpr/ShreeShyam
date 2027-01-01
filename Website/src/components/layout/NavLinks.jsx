"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_LINKS } from "@/constants/site";
import { cn } from "@/utils/format";

export const isActive = (path, href) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

function Links({ path = "" }) {
  return NAV_LINKS.map((l) => {
    const active = isActive(path, l.href);
    return (
      <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={cn("relative py-3 text-sm font-semibold transition-colors after:absolute after:inset-x-0 after:bottom-1.5 after:h-0.5 after:origin-left after:rounded-full after:bg-fresh after:transition-transform hover:text-primary", active ? "text-primary after:scale-x-100" : "text-ink/80 after:scale-x-0 hover:after:scale-x-100")}>
        {l.label}
      </Link>
    );
  });
}

function ActiveLinks() {
  return <Links path={usePathname()} />;
}

export default function NavLinks() {
  return (
    <Suspense fallback={<Links />}>
      <ActiveLinks />
    </Suspense>
  );
}
