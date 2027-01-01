const { body, param, query } = require("express-validator");
const { ORDER_STATUSES, PAYMENT_STATUSES, PAYMENT_METHODS } = require("../constants/order");

const { PLATFORMS } = require("../constants/platform");

const orderIdValidator = [param("orderId").isMongoId().withMessage("Invalid order ID")];

const couponRule = () =>
    body("couponCode")
        .optional({ values: "falsy" })
        .isString().withMessage("Invalid coupon code").bail()
        .trim()
        .isLength({ max: 40 }).withMessage("Invalid coupon code")
        .toUpperCase();

const noteRule = (field) =>
    body(field).optional({ values: "null" }).isString().withMessage(`Invalid ${field}`).bail().trim()
        .isLength({ max: 300 }).withMessage(`${field} must be at most 300 characters`);

const previewValidator = [
    couponRule(),
    body("addressId").optional().isMongoId().withMessage("Invalid delivery address"),
];

const checkoutValidator = [
    body("addressId").isString().withMessage("Select a delivery address").bail().isMongoId().withMessage("Invalid delivery address"),
    body("paymentMethod").isIn(PAYMENT_METHODS).withMessage("Choose Razorpay or Cash on Delivery"),
    body("idempotencyKey")
        .isString().withMessage("Checkout request ID is required").bail()
        .matches(/^[A-Za-z0-9_-]{8,100}$/).withMessage("Invalid checkout request ID"),
    couponRule(),
    body("expectedGrandTotal").optional().isFloat({ min: 0 }).withMessage("Invalid expected total").toFloat(),
];

const verifyPaymentValidator = [
    ...orderIdValidator,
    body("razorpay_order_id").isString().bail().isLength({ min: 5, max: 64 }).withMessage("Invalid payment order"),
    body("razorpay_payment_id").isString().bail().isLength({ min: 5, max: 64 }).withMessage("Invalid payment ID"),
    body("razorpay_signature").isString().bail().isLength({ min: 10, max: 256 }).withMessage("Invalid payment signature"),
];

const paymentOutcomeValidator = [
    ...orderIdValidator,
    body("outcome").isIn(["FAILED", "CANCELLED"]).withMessage("Outcome must be FAILED or CANCELLED"),
    noteRule("reason"),
];

const cancelValidator = [...orderIdValidator, noteRule("reason")];

const listValidator = [
    query("orderStatus").optional({ values: "falsy" }).isIn(ORDER_STATUSES).withMessage("Invalid order status"),
    query("paymentStatus").optional({ values: "falsy" }).isIn(PAYMENT_STATUSES).withMessage("Invalid payment status"),
    query("paymentMethod").optional({ values: "falsy" }).isIn(PAYMENT_METHODS).withMessage("Invalid payment method"),
    query("platform").optional({ values: "falsy" }).isIn(PLATFORMS).withMessage("Invalid platform"),
    query("search").optional().isString().isLength({ max: 100 }).withMessage("Search is too long"),
    query("from").optional({ values: "falsy" }).isISO8601().withMessage("Invalid from date"),
    query("to").optional({ values: "falsy" }).isISO8601().withMessage("Invalid to date"),
];

const adminStatusValidator = [
    ...orderIdValidator,
    body("status").isIn(ORDER_STATUSES).withMessage("Invalid order status"),
    noteRule("note"),
    body("deliveryCode").optional({ values: "falsy" }).isString().withMessage("Enter the 4 digit delivery code").bail().trim()
        .matches(/^\d{4}$/).withMessage("Enter the 4 digit delivery code"),
];

const collectCodValidator = [...orderIdValidator, noteRule("note")];

const couponValidateValidator = [body("code").isString().withMessage("Enter a coupon code").bail().trim().isLength({ min: 1, max: 40 }).withMessage("Enter a coupon code")];

module.exports = {
    orderIdValidator,
    previewValidator,
    checkoutValidator,
    verifyPaymentValidator,
    paymentOutcomeValidator,
    cancelValidator,
    listValidator,
    adminStatusValidator,
    collectCodValidator,
    couponValidateValidator,
};
