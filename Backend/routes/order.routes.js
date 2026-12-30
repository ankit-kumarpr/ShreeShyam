const express = require("express");
const rateLimit = require("express-rate-limit");
const validate = require("../middlewares/validate.middleware");
const { authenticateCustomer } = require("../middlewares/customerAuth.middleware");
const order = require("../controllers/order.controller");
const v = require("../validators/order.validator");

const router = express.Router();

const perCustomer = (windowMs, limit, message) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => `customer:${req.customer._id}`,
        message: { success: false, message, code: "RATE_LIMITED" },
    });

const checkoutLimiter = perCustomer(10 * 60 * 1000, 30, "Too many checkout attempts. Please try again shortly.");
const paymentLimiter = perCustomer(10 * 60 * 1000, 60, "Too many payment requests. Please try again shortly.");
const cancelLimiter = perCustomer(60 * 60 * 1000, 20, "Too many cancellation requests. Please try again later.");

router.use(authenticateCustomer);

router.post("/checkout/preview", v.previewValidator, validate, order.preview);
router.post("/checkout", checkoutLimiter, v.checkoutValidator, validate, order.checkout);
router.get("/my-orders", v.listValidator, validate, order.myOrders);
router.get("/:orderId", v.orderIdValidator, validate, order.getOrder);
router.post("/:orderId/cancel", cancelLimiter, v.cancelValidator, validate, order.cancel);
router.post("/:orderId/payment/verify", paymentLimiter, v.verifyPaymentValidator, validate, order.verifyPayment);
router.post("/:orderId/payment/outcome", paymentLimiter, v.paymentOutcomeValidator, validate, order.paymentOutcome);
router.post("/:orderId/payment/retry", paymentLimiter, v.orderIdValidator, validate, order.retryPayment);
router.get("/:orderId/payment-status", paymentLimiter, v.orderIdValidator, validate, order.paymentStatus);

module.exports = router;
