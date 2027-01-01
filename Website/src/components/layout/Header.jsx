import Link from "next/link";
import { BadgePercent } from "lucide-react";
import Logo from "@/components/common/Logo";
import { ROUTES } from "@/routes/paths";
import AnnouncementBar from "./AnnouncementBar";
import CategoryMenu from "./CategoryMenu";
import HeaderActions from "./HeaderActions";
import LocationSelector from "./LocationSelector";
import MobileMenu from "./MobileMenu";
import NavLinks from "./NavLinks";
import SearchBar from "./SearchBar";

export default function Header({ site }) {
  return (
    <>
      <a href="#main" className="sr-only z-[100] rounded-lg bg-white px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <AnnouncementBar phone={site.phone} />
      <div className="bg-forest lg:hidden">
        <div className="container-x pt-2"><LocationSelector compact /></div>
      </div>
      <header className="sticky top-0 z-40 bg-forest shadow-[0_6px_20px_-12px_rgb(0_0_0/0.5)]">
        <div className="container-x flex flex-wrap items-center gap-x-2 gap-y-2 py-2.5 lg:flex-nowrap lg:gap-6 lg:py-3.5">
          <MobileMenu />
          <Logo light site={site} />
          <div className="hidden lg:block"><LocationSelector /></div>
          <div className="order-last w-full lg:order-none lg:mx-auto lg:max-w-xl lg:flex-1"><SearchBar /></div>
          <div className="ml-auto lg:ml-0"><HeaderActions /></div>
        </div>
      </header>
      <nav aria-label="Main" className="relative z-30 hidden border-b border-line bg-cream lg:block">
        <div className="container-x grid h-13 grid-cols-[1fr_auto_1fr] items-center">
          <CategoryMenu />
          <div className="flex items-center gap-9"><NavLinks /></div>
          <Link href={ROUTES.offers} className="flex items-center justify-self-end gap-1.5 text-sm font-bold text-danger hover:underline">
            <BadgePercent className="size-4" aria-hidden /> Today&apos;s Deals
          </Link>
        </div>
      </nav>
    </>
  );
}
