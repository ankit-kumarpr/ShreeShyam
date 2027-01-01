const DEV_API_URL = "http://localhost:5500/api/v1";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "" : DEV_API_URL)
).replace(/\/+$/, "");

// Generous enough to survive a cold start on the hosted backend.
export const API_TIMEOUT_MS = 30000;

// Tells the catalog API to return only products visible on the website.
export const CATALOG_PLATFORM = "website";

export const PRODUCT_TTL_MS = 30000;

export const ENDPOINTS = {
  categories: "/categories/public",
  banners: "/banners/public",
  content: "/content",
  products: "/products/public",
  product: (id) => `/products/public/${encodeURIComponent(id)}`,
  locationSearch: "/location/search",
  locationPlace: (id) => `/location/place/${encodeURIComponent(id)}`,
  locationReverse: "/location/reverse",
  serviceArea: "/location/service-area",
  auth: {
    register: "/customers/register",
    setPassword: "/customers/set-password",
    login: "/customers/login",
    refresh: "/customers/refresh-token",
    logout: "/customers/logout",
    me: "/customers/me",
    avatar: "/customers/me/avatar",
  },
  addresses: "/customers/addresses",
  address: (id) => `/customers/addresses/${id}`,
  coupons: { public: "/coupons/available", mine: "/customers/coupons" },
  orders: {
    preview: "/orders/checkout/preview",
    checkout: "/orders/checkout",
    verify: (id) => `/orders/${id}/payment/verify`,
    outcome: (id) => `/orders/${id}/payment/outcome`,
    retry: (id) => `/orders/${id}/payment/retry`,
    paymentStatus: (id) => `/orders/${id}/payment-status`,
    list: "/orders/my-orders",
    one: (id) => `/orders/${encodeURIComponent(id)}`,
    cancel: (id) => `/orders/${encodeURIComponent(id)}/cancel`,
  },
  cart: {
    root: "/customers/cart",
    merge: "/customers/cart/merge",
    items: "/customers/cart/items",
    item: (id) => `/customers/cart/items/${id}`,
  },
  wishlist: {
    root: "/customers/wishlist",
    merge: "/customers/wishlist/merge",
    items: "/customers/wishlist/items",
    item: (id) => `/customers/wishlist/items/${id}`,
  },
};

export const CACHE_TAGS = {
  categories: "categories",
  products: "products",
  coupons: "coupons",
  banners: "banners",
  content: "content",
};
