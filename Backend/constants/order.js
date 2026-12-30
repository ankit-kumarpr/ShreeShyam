const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"];
const PAYMENT_METHODS = ["RAZORPAY", "COD"];

const ORDER_TRANSITIONS = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["PACKED", "CANCELLED"],
    PACKED: ["OUT_FOR_DELIVERY", "CANCELLED"],
    OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
    DELIVERED: [],
    CANCELLED: [],
};

const CUSTOMER_CANCELLABLE = ["PENDING", "CONFIRMED", "PROCESSING"];

const canTransition = (from, to) => (ORDER_TRANSITIONS[from] || []).includes(to);

// An online order can only move forward once the gateway has confirmed payment.
const adminTransitions = (order) =>
    (ORDER_TRANSITIONS[order.orderStatus] || []).filter((next) => {
        if (next === "CANCELLED") return true;
        if (order.paymentMethod === "RAZORPAY" && order.paymentStatus !== "PAID") return false;
        return true;
    });

const canCustomerCancel = (order) => CUSTOMER_CANCELLABLE.includes(order.orderStatus);

const canRetryPayment = (order, now = new Date()) =>
    order.paymentMethod === "RAZORPAY" &&
    order.orderStatus === "PENDING" &&
    ["PENDING", "FAILED"].includes(order.paymentStatus) &&
    Boolean(order.reservationExpiresAt) &&
    new Date(order.reservationExpiresAt) > now;

const canCollectCod = (order) =>
    order.paymentMethod === "COD" &&
    order.paymentStatus === "PENDING" &&
    ["OUT_FOR_DELIVERY", "DELIVERED"].includes(order.orderStatus);

module.exports = {
    ORDER_STATUSES,
    PAYMENT_STATUSES,
    PAYMENT_METHODS,
    ORDER_TRANSITIONS,
    CUSTOMER_CANCELLABLE,
    canTransition,
    adminTransitions,
    canCustomerCancel,
    canRetryPayment,
    canCollectCod,
};
