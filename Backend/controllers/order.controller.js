const Order = require("../models/Order");
const orders = require("../services/order.service");
const { handle, ok } = require("../utils/apiError");
const { platformOf } = require("../constants/platform");
const { parsePagination } = require("../utils/catalogHelpers");

const view = ({ order, payment }) => orders.serializeOrder(order, payment);

const preview = handle(async (req, res) => {
    ok(res, "Checkout summary", await orders.previewCheckout(req.customer, req.body?.couponCode, req.body?.addressId, platformOf(req)));
});

const checkout = handle(async (req, res) => {
    const { addressId, paymentMethod, couponCode, idempotencyKey, expectedGrandTotal } = req.body;
    const result = await orders.createCheckout(req.customer, { addressId, paymentMethod, couponCode, idempotencyKey, expectedGrandTotal, platform: platformOf(req) });
    const message = result.order.paymentMethod === "COD" ? "Order placed" : "Payment initiated";
    ok(res, message, result, result.replayed ? 200 : 201);
});

const myOrders = handle(async (req, res) => {
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const filter = { customerId: req.customer._id };
    if (req.query.orderStatus) filter.orderStatus = req.query.orderStatus;
    const [list, total] = await Promise.all([
        Order.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        Order.countDocuments(filter),
    ]);
    const ready = await orders.ensureDeliveryCodes(list);
    ok(res, "Orders loaded", ready.map((o) => orders.serializeSummary(o)), 200, {
        pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
    });
});

const getOrder = handle(async (req, res) => {
    ok(res, "Order loaded", view(await orders.loadCustomerOrder(req.customer._id, req.params.orderId)));
});

const cancel = handle(async (req, res) => {
    ok(res, "Order cancelled", view(await orders.cancelByCustomer(req.customer, req.params.orderId, req.body?.reason)));
});

const verifyPayment = handle(async (req, res) => {
    const result = view(await orders.verifyPayment(req.customer, req.params.orderId, req.body));
    ok(res, result.paymentStatus === "PAID" ? "Payment verified" : "Payment status updated", result);
});

const paymentOutcome = handle(async (req, res) => {
    ok(res, "Payment status updated", view(await orders.reportPaymentOutcome(req.customer, req.params.orderId, req.body)));
});

const retryPayment = handle(async (req, res) => {
    ok(res, "Payment retry ready", await orders.retryPayment(req.customer, req.params.orderId));
});

const paymentStatus = handle(async (req, res) => {
    const result = view(await orders.getPaymentStatus(req.customer, req.params.orderId));
    ok(res, "Payment status", {
        orderId: result.id,
        orderNumber: result.orderNumber,
        paymentMethod: result.paymentMethod,
        paymentStatus: result.paymentStatus,
        orderStatus: result.orderStatus,
        canRetryPayment: result.canRetryPayment,
        payment: result.payment,
        order: result,
    });
});

module.exports = { preview, checkout, myOrders, getOrder, cancel, verifyPayment, paymentOutcome, retryPayment, paymentStatus };
