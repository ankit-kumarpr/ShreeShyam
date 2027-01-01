const Order = require("../models/Order");
const orders = require("../services/order.service");
const { ApiError, handle, ok } = require("../utils/apiError");
const { platformFilter } = require("../constants/platform");
const { esc, parsePagination } = require("../utils/catalogHelpers");

const view = ({ order, payment }) => orders.serializeOrder(order, payment, { admin: true });

const listOrders = handle(async (req, res) => {
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const { orderStatus, paymentStatus, paymentMethod, platform, search, from, to } = req.query;
    const base = {};
    if (paymentStatus) base.paymentStatus = paymentStatus;
    if (paymentMethod) base.paymentMethod = paymentMethod;
    if (platform) base.placedFrom = platformFilter(platform);
    if (from || to) {
        base.createdAt = {};
        if (from) base.createdAt.$gte = new Date(from);
        if (to) {
            const end = new Date(to);
            if (/^\d{4}-\d{2}-\d{2}$/.test(to)) end.setUTCHours(23, 59, 59, 999);
            base.createdAt.$lte = end;
        }
    }
    const term = String(search || "").trim();
    if (term) {
        const rx = new RegExp(esc(term), "i");
        base.$or = [
            { orderNumber: rx },
            { "customer.name": rx },
            { "customer.phone": rx },
            { "customer.email": rx },
            { "customer.customerCode": rx },
            { "deliveryAddressSnapshot.phone": rx },
            { razorpayOrderId: rx },
        ];
    }
    const filter = orderStatus ? { ...base, orderStatus } : base;

    const [list, total, grouped] = await Promise.all([
        Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        Order.countDocuments(filter),
        Order.aggregate([{ $match: base }, { $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
    ]);
    const statusCounts = Object.fromEntries(grouped.map((row) => [row._id, row.count]));
    ok(res, "Orders loaded", list.map((o) => orders.serializeSummary(o, { admin: true })), 200, {
        pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
        statusCounts,
    });
});

const getOrder = handle(async (req, res) => {
    ok(res, "Order loaded", view(await orders.loadOrder({ _id: req.params.orderId })));
});

const updateStatus = handle(async (req, res) => {
    ok(res, "Order status updated", view(await orders.updateStatusByAdmin(req.user, req.params.orderId, req.body.status, req.body.note, req.body.deliveryCode)));
});

const collectCod = handle(async (req, res) => {
    ok(res, "Cash payment recorded", view(await orders.collectCod(req.user, req.params.orderId, req.body?.note)));
});

// Re-checks the gateway; the resulting status always comes from Razorpay.
const syncPayment = handle(async (req, res) => {
    const { order } = await orders.loadOrder({ _id: req.params.orderId });
    if (order.paymentMethod !== "RAZORPAY") throw new ApiError(400, "Only online payments can be synced", "NO_ONLINE_PAYMENT");
    ok(res, "Payment status synced", view(await orders.reconcilePayment(order._id)));
});

module.exports = { listOrders, getOrder, updateStatus, collectCod, syncPayment };
