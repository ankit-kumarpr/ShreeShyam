const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const CustomerCart = require("../models/CustomerCart");
const pricing = require("../services/pricing.service");
const { platformOf } = require("../constants/platform");
const { handle, ok } = require("../utils/apiError");

const listCoupons = handle(async (req, res) => {
    const coupons = await Coupon.find(pricing.couponWindow()).sort({ minOrderAmount: 1, createdAt: -1 }).limit(100).lean();
    const usage = await Order.aggregate([
        { $match: { customerId: req.customer._id, "coupon.couponId": { $in: coupons.map((c) => c._id) }, orderStatus: { $nin: ["CANCELLED", "PENDING"] } } },
        { $group: { _id: "$coupon.couponId", count: { $sum: 1 } } },
    ]);
    const used = new Map(usage.map((u) => [String(u._id), u.count]));
    const available = coupons.filter(
        (c) =>
            (!c.usageLimit || c.usedCount < c.usageLimit) &&
            (!c.perUserLimit || (used.get(String(c._id)) || 0) < c.perUserLimit)
    );
    ok(res, "Coupons loaded", available.map(pricing.serializeCoupon));
});

const validateCoupon = handle(async (req, res) => {
    const cart = await CustomerCart.findOne({ customer: req.customer._id }).lean();
    const held = await Order.find({ customerId: req.customer._id, orderStatus: "PENDING", inventoryState: "DEDUCTED" })
        .select("items coupon")
        .lean();
    const quote = await pricing.buildQuote({ cart, customerId: req.customer._id, couponCode: req.body.code, held, platform: platformOf(req) });
    ok(res, "Coupon applied", { coupon: pricing.serializeCoupon(quote.coupon), pricing: quote.pricing });
});

const publicCoupons = handle(async (req, res) => {
    const coupons = await Coupon.find(pricing.couponWindow()).sort({ minOrderAmount: 1, createdAt: -1 }).limit(100).lean();
    ok(res, "Coupons loaded", coupons.filter((c) => !c.usageLimit || c.usedCount < c.usageLimit).map(pricing.serializeCoupon));
});

module.exports = { listCoupons, validateCoupon, publicCoupons };
