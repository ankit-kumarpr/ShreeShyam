"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ChevronRight, CircleHelp, Heart, Menu, Package, UserRound } from "lucide-react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import ProductImage from "@/components/product/ProductImage";
import { NAV_LINKS } from "@/constants/site";
import { ROUTES } from "@/routes/paths";
import ErrorState from "@/components/common/ErrorState";
import { useCategories } from "@/components/providers/CategoriesProvider";
import { useAuthStore } from "@/store/authStore";

const extras = [
  { label: "My Account", href: ROUTES.account, Icon: UserRound },
  { label: "My Orders", href: ROUTES.orders, Icon: Package },
  { label: "Wishlist", href: ROUTES.wishlist, Icon: Heart },
  { label: "Help & FAQs", href: ROUTES.faq, Icon: CircleHelp },
];

function CategoryLinks({ onSelect }) {
  const { categories, error, retry, retrying } = useCategories();
  if (error) return <ErrorState compact title="Couldn't load categories" message={error} onRetry={retry} retrying={retrying} />;
  if (!categories.length) return <p className="px-3 py-2 text-sm text-muted-strong">No categories available.</p>;

  return categories.map((c) => (
    <Link key={c.id} href={ROUTES.category(c.slug)} onClick={onSelect} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-mint">
      <ProductImage src={c.image} alt="" className="size-10" sizes="40px" cover /> {c.name}
    </Link>
  ));
}

export default function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const loggedIn = useAuthStore((s) => s.isLoggedIn);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-ml-2 grid size-10 place-items-center rounded-xl text-white hover:bg-white/10 lg:hidden">
        <Menu className="size-6" />
      </button>
      <Modal open={open} onClose={close} title="Menu" variant="left">
        {!loggedIn && (
          <div className="mb-5 grid grid-cols-2 gap-2">
            <Button href={ROUTES.login} onClick={close}>Login</Button>
            <Button href={ROUTES.register} variant="outline" onClick={close}>Register</Button>
          </div>
        )}
        <nav aria-label="Mobile">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={close} className="flex items-center justify-between rounded-xl px-3 py-3 font-bold hover:bg-mint">
              {l.label} <ChevronRight className="size-4 text-muted" aria-hidden />
            </Link>
          ))}
        </nav>
        <p className="mt-5 mb-2 px-3 text-xs font-bold tracking-wider text-muted-strong uppercase">Categories</p>
        <CategoryLinks onSelect={close} />
        <div className="mt-4 border-t border-line pt-4">
          {extras.map(({ label, href, Icon }) => (
            <Link key={href} href={href} onClick={close} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-mint">
              <Icon className="size-5 text-primary" aria-hidden /> {label}
            </Link>
          ))}
        </div>
      </Modal>
    </>
  );
}
