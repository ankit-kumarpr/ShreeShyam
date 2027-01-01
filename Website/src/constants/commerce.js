export const MAX_QTY_PER_ITEM = 10;
export const LOW_STOCK_THRESHOLD = 10;
export const PAGE_SIZE = 12;
export const SALE_MIN_DISCOUNT = 10;
export const PRICE_FILTER_MAX = 2000;

// Values are the sort keys the catalog API understands.
export const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "priceLow", label: "Price: Low to High" },
  { value: "priceHigh", label: "Price: High to Low" },
  { value: "discount", label: "Biggest Discount" },
];

export const PAYMENT_METHODS = {
  RAZORPAY: { label: "Pay Online", detail: "UPI, cards, net banking and wallets via Razorpay", tags: ["UPI", "Cards"] },
  COD: { label: "Cash on Delivery", detail: "Pay in cash when your order arrives", tags: ["COD"] },
};

export const ACCEPTED_PAYMENTS = ["UPI", "VISA", "Net Banking", "COD"];

export const ADDRESS_TYPES = { HOME: "Home", WORK: "Work", OTHER: "Other" };

export const ORDER_STEPS = [
  { id: "CONFIRMED", label: "Order Confirmed" },
  { id: "PROCESSING", label: "Processing" },
  { id: "PACKED", label: "Packed" },
  { id: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { id: "DELIVERED", label: "Delivered" },
];

export const ORDER_STATUS = {
  PENDING: { label: "Payment Pending", tone: "amber" },
  CONFIRMED: { label: "Confirmed", tone: "amber" },
  PROCESSING: { label: "Processing", tone: "blue" },
  PACKED: { label: "Packed", tone: "blue" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", tone: "blue" },
  DELIVERED: { label: "Delivered", tone: "green" },
  CANCELLED: { label: "Cancelled", tone: "red" },
};

export const STORAGE_KEYS = {
  // v2 holds real product ids; v1 held demo ids.
  cart: "ssg-cart-v2",
  wishlist: "ssg-wishlist-v2",
  location: "ssg-location",
  auth: "ssg-auth",
  tokens: "ssg-tokens",
  session: "ssg-session",
};
