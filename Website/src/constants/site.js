import { ROUTES } from "@/routes/paths";

// Fallbacks only; live details come from the admin company profile.
export const SITE = {
  name: "Shree Shyam Traders",
  tagline: "Quality Groceries Delivered to Your Doorstep",
  year: 2026,
};

export const NAV_LINKS = [
  { label: "Home", href: ROUTES.home },
  { label: "Shop", href: ROUTES.shop },
  { label: "Offers", href: ROUTES.offers },
  { label: "About Us", href: ROUTES.about },
  { label: "Contact Us", href: ROUTES.contact },
];

export const POLICY_LINKS = [
  { label: "Privacy Policy", href: ROUTES.privacy },
  { label: "Terms & Conditions", href: ROUTES.terms },
  { label: "Refund Policy", href: ROUTES.refund },
  { label: "Shipping Policy", href: ROUTES.shipping },
];

export const FOOTER_LINKS = [
  {
    title: "Quick Links",
    links: [...NAV_LINKS.slice(1), { label: "FAQs", href: ROUTES.faq }],
  },
  {
    title: "My Account",
    links: [
      { label: "My Account", href: ROUTES.account },
      { label: "Wishlist", href: ROUTES.wishlist },
      { label: "My Cart", href: ROUTES.cart },
      { label: "Login / Register", href: ROUTES.login },
    ],
  },
  { title: "Policies", links: POLICY_LINKS },
];
