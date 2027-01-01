import { PAYMENT_METHODS } from "@/constants/commerce";

// An order counts as placed only once the backend has confirmed it.
export const isOrderPlaced = (order) =>
  Boolean(order) &&
  !["PENDING", "CANCELLED"].includes(order.orderStatus) &&
  (order.paymentMethod === "COD" || order.paymentStatus === "PAID");

export const paymentLabel = (method) => PAYMENT_METHODS[method]?.label || method;

export const newCheckoutKey = () =>
  `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;

// Keep the key when the outcome is unknown, so a retry can't create a second order.
export function shouldResetCheckoutKey(error) {
  const status = Number(error?.status);
  if (!status || status >= 500) return false;
  return error.code !== "RATE_LIMITED" && error.code !== "CHECKOUT_IN_PROGRESS";
}

export const formatAddress = (a) =>
  `${[a.houseNumber, a.street, a.area, a.landmark, a.city, a.state].filter(Boolean).join(", ")} – ${a.pincode}`;

export const hasCoordinates = (a) => Number.isFinite(a?.latitude) && Number.isFinite(a?.longitude);
