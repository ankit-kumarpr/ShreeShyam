import { useCallback, useState } from "react";
import { ENDPOINTS } from "@/constants/api";
import { clearApiCache } from "@/services/api/client";
import { retryPayment } from "@/services/orderService";
import { payForOrder } from "@/services/paymentService";
import { useCartStore } from "@/store/cartStore";
import { reloadCart } from "@/store/customerSync";
import { forgetProducts } from "@/store/productStore";
import { toast } from "@/store/uiStore";
import { isOrderPlaced } from "@/utils/order";

// After the backend settles an order, refresh the cart and cached stock.
export async function syncAfterOrder(order) {
  clearApiCache(ENDPOINTS.products);
  forgetProducts();
  if (isOrderPlaced(order)) useCartStore.getState().removeCoupon();
  await reloadCart();
  return order;
}

export async function payAndSync(orderId, checkout) {
  try {
    const { order, result } = await payForOrder(orderId, checkout);
    if (!isOrderPlaced(order)) toast(result.type === "cancelled" ? "Payment cancelled" : result.reason || "Payment was not completed", { type: "error" });
    return await syncAfterOrder(order);
  } catch (error) {
    toast(error.message, { type: "error" });
    return null;
  }
}

export function useRetryPayment(onSettled) {
  const [busy, setBusy] = useState(false);
  const retry = useCallback(async (orderId) => {
    setBusy(true);
    let settled = null;
    try {
      const { order, checkout } = await retryPayment(orderId);
      settled = checkout ? await payAndSync(orderId, checkout) : await syncAfterOrder(order);
      if (isOrderPlaced(settled)) toast("Payment successful");
    } catch (error) {
      toast(error.message, { type: "error" });
    } finally {
      setBusy(false);
    }
    onSettled(settled);
  }, [onSettled]);
  return { retry, busy };
}
