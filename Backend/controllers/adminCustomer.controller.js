const Customer = require("../models/Customer");
const CustomerAddress = require("../models/CustomerAddress");
const Order = require("../models/Order");
const orders = require("../services/order.service");
const { platformFilter } = require("../constants/platform");
const { ApiError, handle, ok } = require("../utils/apiError");
const { esc, parsePagination } = require("../utils/catalogHelpers");

const FIELDS = "customerId name phone email accountStatus lastLoginAt registeredFrom lastLoginFrom createdAt";

// Counts placed orders only; unpaid online checkouts and cancelled orders are excluded.
const orderStats = async (ids) => {
    const rows = await Order.aggregate([
        { $match: { customerId: { $in: ids }, orderStatus: { $nin: ["PENDING", "CANCELLED"] } } },
        { $group: { _id: "$customerId", totalOrders: { $sum: 1 }, totalSpent: { $sum: "$grandTotal" }, lastOrderAt: { $max: "$createdAt" } } },
    ]);
    return new Map(rows.map((r) => [String(r._id), r]));
};

const serialize = (customer, stats) => ({
    id: customer._id,
    customerId: customer.customerId,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    accountStatus: customer.accountStatus,
    lastLoginAt: customer.lastLoginAt,
    registeredFrom: customer.registeredFrom || "app",
    lastLoginFrom: customer.lastLoginFrom || null,
    createdAt: customer.createdAt,
    totalOrders: stats?.totalOrders || 0,
    totalSpent: Math.round((stats?.totalSpent || 0) * 100) / 100,
    lastOrderAt: stats?.lastOrderAt || null,
});

const listCustomers = handle(async (req, res) => {
    const { pageNum, limitNum } = parsePagination(req.query.page, req.query.limit);
    const filter = {};
    if (req.query.status) filter.accountStatus = req.query.status;
    if (req.query.platform) filter.registeredFrom = platformFilter(req.query.platform);
    const term = String(req.query.search || "").trim();
    if (term) {
        const rx = new RegExp(esc(term), "i");
        filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { customerId: rx }];
    }

    const [list, total] = await Promise.all([
        Customer.find(filter).select(FIELDS).sort({ createdAt: -1, _id: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        Customer.countDocuments(filter),
    ]);
    const stats = await orderStats(list.map((c) => c._id));
    ok(res, "Customers loaded", list.map((c) => serialize(c, stats.get(String(c._id)))), 200, {
        pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
    });
});

const getCustomer = handle(async (req, res) => {
    const customer = await Customer.findById(req.params.customerId).select(FIELDS).lean();
    if (!customer) throw new ApiError(404, "Customer not found", "CUSTOMER_NOT_FOUND");
    const [stats, addresses, recent] = await Promise.all([
        orderStats([customer._id]),
        CustomerAddress.find({ customer: customer._id }).sort({ isDefault: -1, createdAt: -1 }).lean(),
        Order.find({ customerId: customer._id }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);
    ok(res, "Customer loaded", {
        ...serialize(customer, stats.get(String(customer._id))),
        addresses: addresses.map(({ _id, customer: _owner, ...rest }) => ({ id: _id, ...rest })),
        recentOrders: recent.map((o) => orders.serializeSummary(o, { admin: true })),
    });
});

module.exports = { listCustomers, getCustomer };
