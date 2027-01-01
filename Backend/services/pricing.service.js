const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const { checkoutConfig } = require("../config/checkout");
const { ApiError } = require("../utils/apiError");
const { inspectLine, limitIssue, primaryImage } = require("../utils/customerCatalog");
const { overlayWarehouseStock } = require("./stock.service");
const { requireDelivery } = require("./fulfillment.service");

const toPaise = (rupees) => Math.round((Number(rupees) || 0) * 100);
const toRupees = (paise) => Math.round(paise) / 100;

const loadCatalogInSession = async (lines, session) => {
    const products = await Product.find({ _id: { $in: lines.map((l) => l.product) } })
        .populate({ path: "category", select: "status", options: { session } })
        .session(session)
        .lean();
    const variants = await ProductVariant.find({ _id: { $in: lines.map((l) => l.variant) } }).session(session).lean();
    return {
        products: new Map(products.map((p) => [String(p._id), p])),
        variants: new Map(variants.map((v) => [String(v._id), v])),
    };
};

const couponWindow = (now = new Date()) => ({
    status: "ACTIVE",
    startDate: { $lte: now },
    $or: [{ endDate: null }, { endDate: { $gte: now } }],
});

const couponUses = (couponId, customerId, session = null) =>
    Order.countDocuments({ "coupon.couponId": couponId, customerId, orderStatus: { $ne: "CANCELLED" } }).session(session);

const couponDiscountPaise = (coupon, itemsPaise) => {
    let discount =
        coupon.discountType === "PERCENT"
            ? Math.round((itemsPaise * coupon.discountValue) / 100)
            : toPaise(coupon.discountValue);
    if (coupon.discountType === "PERCENT" && coupon.maxDiscountAmount > 0)
        discount = Math.min(discount, toPaise(coupon.maxDiscountAmount));
    return Math.max(0, Math.min(discount, itemsPaise));
};

const resolveCoupon = async (code, customerId, itemsPaise, session = null, held = []) => {
    const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() }).session(session).lean();
    const now = new Date();
    const invalid = (message) => new ApiError(400, message, "INVALID_COUPON");
    if (!coupon || coupon.status !== "ACTIVE") throw invalid("This coupon is not valid");
    if (coupon.startDate && coupon.startDate > now) throw invalid("This coupon is not active yet");
    if (coupon.endDate && coupon.endDate < now) throw invalid("This coupon has expired");
    const own = held.filter((o) => String(o.coupon?.couponId) === String(coupon._id)).length;
    if (coupon.usageLimit > 0 && coupon.usedCount - own >= coupon.usageLimit) throw invalid("This coupon has reached its usage limit");
    if (coupon.perUserLimit > 0 && (await couponUses(coupon._id, customerId, session)) - own >= coupon.perUserLimit)
        throw invalid("You have already used this coupon");
    if (itemsPaise < toPaise(coupon.minOrderAmount))
        throw invalid(`Add items worth ₹${coupon.minOrderAmount} to use this coupon`);
    return coupon;
};

const serializeCoupon = (coupon) => ({
    id: coupon._id,
    code: coupon.code,
    title: coupon.title,
    description: coupon.description,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    maxDiscountAmount: coupon.maxDiscountAmount,
    minOrderAmount: coupon.minOrderAmount,
    endDate: coupon.endDate,
});

const chargesFor = (itemsPaise, config) => {
    const threshold = toPaise(config.freeDeliveryThreshold);
    const delivery = threshold > 0 && itemsPaise >= threshold ? 0 : toPaise(config.deliveryCharge);
    return { delivery, handling: toPaise(config.handlingCharge) };
};

// Builds the authoritative quote from the stored cart. Amounts are computed in paise.
const buildQuote = async ({ cart, customerId, couponCode, session = null, held = [], lat, lng, platform = "app" }) => {
    if (!cart || !cart.items.length) throw new ApiError(400, "Your cart is empty", "EMPTY_CART");
    const config = checkoutConfig();
    const catalog = await loadCatalogInSession(cart.items, session);
    catalog.platform = platform;
    const fulfillment = await requireDelivery(lat, lng);
    await overlayWarehouseStock(catalog.variants, { lat, lng, warehouseId: fulfillment.warehouse?.id || null, session });
    for (const order of held) {
        if (fulfillment.warehouse?.id && String(order.warehouse || "") !== String(fulfillment.warehouse.id)) continue;
        for (const item of order.items) {
            const variant = catalog.variants.get(String(item.variantId));
            if (variant) variant.stock = (variant.stock || 0) + item.quantity;
        }
    }

    const lines = cart.items.map((line) => {
        const inspected = inspectLine(catalog, line.product, line.variant);
        const issue = inspected.issue || (line.quantity > inspected.limit ? limitIssue(inspected) : null);
        if (issue) {
            const status = issue.code.endsWith("NOT_FOUND") ? 404 : 409;
            throw new ApiError(status, issue.message, issue.code, { productId: line.product, variantId: line.variant });
        }
        const { product, variant } = inspected;
        const final = toPaise(variant.sellingPrice);
        const unit = Math.max(toPaise(variant.mrp), final);
        return { line, product, variant, unit, final, total: final * line.quantity };
    });

    const mrpPaise = lines.reduce((sum, l) => sum + l.unit * l.line.quantity, 0);
    const itemsPaise = lines.reduce((sum, l) => sum + l.total, 0);
    const coupon = couponCode ? await resolveCoupon(couponCode, customerId, itemsPaise, session, held) : null;
    const couponPaise = coupon ? couponDiscountPaise(coupon, itemsPaise) : 0;
    const taxableShare = itemsPaise > 0 ? (itemsPaise - couponPaise) / itemsPaise : 0;

    let taxRaw = 0;
    const items = lines.map(({ line, product, variant, unit, final, total }) => {
        const gstPercent = product.gstPercent || 0;
        const taxable = total * taxableShare;
        const lineTax = config.gstInclusive ? taxable - taxable / (1 + gstPercent / 100) : (taxable * gstPercent) / 100;
        taxRaw += lineTax;
        return {
            productId: product._id,
            variantId: variant._id,
            productName: product.name,
            productImage: primaryImage(variant.images) || primaryImage(product.images),
            variantName: variant.name,
            packQuantity: variant.quantity,
            unit: variant.unit,
            sku: variant.sku,
            quantity: line.quantity,
            unitPrice: toRupees(unit),
            discount: toRupees(unit - final),
            finalPrice: toRupees(final),
            itemTotal: toRupees(total),
            gstPercent,
            taxAmount: toRupees(lineTax),
        };
    });

    const taxPaise = Math.round(taxRaw);
    const productDiscount = mrpPaise - itemsPaise;
    const { delivery, handling } = chargesFor(itemsPaise, config);
    const grand = itemsPaise - couponPaise + delivery + handling + (config.gstInclusive ? 0 : taxPaise);

    return {
        items,
        coupon,
        pricing: {
            itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
            subtotal: toRupees(mrpPaise),
            itemTotal: toRupees(itemsPaise),
            productDiscount: toRupees(productDiscount),
            couponDiscount: toRupees(couponPaise),
            discountAmount: toRupees(productDiscount + couponPaise),
            deliveryCharge: toRupees(delivery),
            handlingCharge: toRupees(handling),
            taxAmount: toRupees(taxPaise),
            taxInclusive: config.gstInclusive,
            grandTotal: toRupees(grand),
            currency: "INR",
        },
    };
};

const consumeCoupon = async (coupon, session) => {
    const filter = { _id: coupon._id, status: "ACTIVE" };
    if (coupon.usageLimit > 0) filter.usedCount = { $lt: coupon.usageLimit };
    const res = await Coupon.updateOne(filter, { $inc: { usedCount: 1 } }, { session });
    if (!res.modifiedCount) throw new ApiError(409, "This coupon is no longer available", "INVALID_COUPON");
};

const releaseCoupon = async (couponId, session) => {
    await Coupon.updateOne({ _id: couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
};

module.exports = {
    toPaise,
    toRupees,
    buildQuote,
    chargesFor,
    couponWindow,
    couponUses,
    resolveCoupon,
    couponDiscountPaise,
    serializeCoupon,
    consumeCoupon,
    releaseCoupon,
};
