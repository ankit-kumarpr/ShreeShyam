import { ENDPOINTS } from "@/constants/api";
import { customerApi } from "./api/customerClient";

const { orders } = ENDPOINTS;
const withCoupon = (body, couponCode) => (couponCode ? { ...body, couponCode } : body);

export const previewCheckout = ({ addressId, couponCode }) =>
  customerApi.post(orders.preview, withCoupon({ addressId }, couponCode));

export const placeOrder = ({ couponCode, ...body }) => customerApi.post(orders.checkout, withCoupon(body, couponCode));

export async function fetchOrders({ page = 1, limit = 10, status } = {}) {
  const { data, pagination } = await customerApi.page(orders.list, { params: { page, limit, ...(status && { orderStatus: status }) } });
  return { items: data, total: pagination.total, pages: pagination.pages };
}

export const fetchOrder = (id) => customerApi.get(orders.one(id));
export const cancelOrder = (id, reason) => customerApi.post(orders.cancel(id), { reason });

export const verifyPayment = (id, { razorpay_order_id, razorpay_payment_id, razorpay_signature }) =>
  customerApi.post(orders.verify(id), { razorpay_order_id, razorpay_payment_id, razorpay_signature });
export const reportPaymentOutcome = (id, outcome, reason) =>
  customerApi.post(orders.outcome(id), { outcome, ...(reason && { reason: String(reason).slice(0, 300) }) });
export const retryPayment = (id) => customerApi.post(orders.retry(id), {});
export const fetchPaymentStatus = (id) => customerApi.get(orders.paymentStatus(id)).then((d) => d.order);
