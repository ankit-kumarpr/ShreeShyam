const crypto = require("crypto");
const Razorpay = require("razorpay");
const { ApiError } = require("../utils/apiError");

let client = null;
let clientKey = null;

const isConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const getClient = () => {
    if (!isConfigured()) throw new ApiError(503, "Online payment is currently unavailable", "GATEWAY_UNAVAILABLE");
    const key = `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`;
    if (!client || clientKey !== key) {
        client = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
        clientKey = key;
    }
    return client;
};

const gatewayError = (error, action) => {
    if (error instanceof ApiError) return error;
    const detail = error?.error?.description || error?.message || "unknown error";
    console.error(`[${new Date().toISOString()}] Razorpay ${action} failed:`, detail);
    const wrapped = new ApiError(502, "Payment gateway is not responding. Please try again.", "GATEWAY_ERROR");
    wrapped.gatewayStatus = error?.statusCode;
    wrapped.detail = detail;
    return wrapped;
};

const call = async (action, fn) => {
    const rzp = getClient();
    try {
        return await fn(rzp);
    } catch (error) {
        throw gatewayError(error, action);
    }
};

const hmac = (secret, payload) => crypto.createHmac("sha256", secret).update(payload).digest("hex");

const safeEqual = (expected, actual) => {
    if (typeof actual !== "string" || actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
};

const gateway = {
    isConfigured,
    keyId: () => process.env.RAZORPAY_KEY_ID,
    createOrder: ({ amountPaise, receipt, notes }) =>
        call("create order", (rzp) => rzp.orders.create({ amount: amountPaise, currency: "INR", receipt, notes })),
    fetchOrderPayments: async (razorpayOrderId) => {
        const res = await call("fetch order payments", (rzp) => rzp.orders.fetchPayments(razorpayOrderId));
        return res?.items || [];
    },
    fetchPayment: (paymentId) => call("fetch payment", (rzp) => rzp.payments.fetch(paymentId)),
    capturePayment: (paymentId, amountPaise) =>
        call("capture payment", (rzp) => rzp.payments.capture(paymentId, amountPaise, "INR")),
    refundPayment: (paymentId, amountPaise, receipt) =>
        call("refund payment", (rzp) => rzp.payments.refund(paymentId, { amount: amountPaise, speed: "normal", receipt })),
    fetchRefunds: async (paymentId) => {
        const res = await call("fetch refunds", (rzp) => rzp.payments.fetchMultipleRefund(paymentId));
        return res?.items || [];
    },
    verifyPaymentSignature: (razorpayOrderId, paymentId, signature) =>
        isConfigured() && safeEqual(hmac(process.env.RAZORPAY_KEY_SECRET, `${razorpayOrderId}|${paymentId}`), signature),
    verifyWebhookSignature: (rawBody, signature) => {
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        return Boolean(secret) && safeEqual(hmac(secret, rawBody), signature);
    },
};

module.exports = gateway;
