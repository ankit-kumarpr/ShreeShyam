import { ROUTES } from "@/routes/paths";

export const announcements = [
  { text: "Pay online or choose Cash on Delivery", href: ROUTES.shop },
  { text: "Save more with coupons at checkout", href: ROUTES.offers },
  { text: "Ghee and daily staples delivered to your doorstep", href: ROUTES.shop },
];

export const heroSlides = [
  {
    id: "h1",
    eyebrow: "Kitchen staples",
    title: "Ghee, Rice & Daily Essentials",
    subtitle: "Delivered to Your Doorstep",
    text: "Pure desi ghee, aged basmati, honey and cooking oil for everyday Indian cooking.",
    cta: { label: "Shop Staples", href: ROUTES.shop },
    secondary: { label: "View Offers", href: ROUTES.offers },
    badge: { top: "Up to", value: "30%", bottom: "Off" },
    image: "/images/banners/staples.webp",
    alt: "Desi ghee, basmati rice, honey, milk and cooking oil",
    theme: "green",
    floaters: ["ghee", "honey", "milk", "chai"],
  },
  {
    id: "h2",
    eyebrow: "Morning chai",
    title: "Garma Garam Chai, Ready",
    subtitle: "Tea, Honey & Tea-Time Biscuits",
    text: "Start the day with a strong cup of chai, a spoon of honey and fresh biscuits.",
    cta: { label: "Shop Chai", href: ROUTES.shop },
    secondary: { label: "Explore All", href: ROUTES.shop },
    badge: { top: "Up to", value: "25%", bottom: "Off" },
    image: "/images/banners/chai.webp",
    alt: "Cup of chai with honey, ghee and biscuits",
    theme: "cream",
    floaters: ["chai", "honey", "ghee", "milk"],
  },
  {
    id: "h3",
    eyebrow: "Pantry favourites",
    title: "Stock Your Kitchen",
    subtitle: "Ghee, Oil & Basmati Rice",
    text: "Everyday staples at family prices, packed carefully and delivered the same day.",
    cta: { label: "Shop Kitchen", href: ROUTES.shop },
    secondary: { label: "View Offers", href: ROUTES.offers },
    badge: { top: "Flat", value: "20%", bottom: "Off" },
    image: "/images/banners/kitchen.webp",
    alt: "Ghee jar with cooking oil, rice and honey",
    theme: "peach",
    floaters: ["ghee", "honey", "chai", "milk"],
  },
];

export const offersHero = {
  eyebrow: "Limited time deals",
  title: "Special Offers Just for You!",
  subtitle: "Save More. Live Better.",
  cta: { label: "Shop Now", href: "#deals" },
  image: "/images/banners/staples.webp",
  theme: "cream",
};
