const mongoose = require("mongoose");
const CustomerCart = require("../models/CustomerCart");
const Order = require("../models/Order");
const { checkoutConfig } = require("../config/checkout");
const { chargesFor, toPaise, toRupees } = require("../services/pricing.service");
const { isId, primaryImage, loadCatalog, inspectLine, limitIssue } = require("../utils/customerCatalog");
const { overlayWarehouseStock } = require("../services/stock.service");
const { resolveWarehouse } = require("../services/fulfillment.service");
const { platformOf } = require("../constants/platform");

const MAX_LINES = 100;

class CartError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

const round = (n) => Math.round(n * 100) / 100;
const sameLine = (item, productId, variantId) =>
    String(item.product) === String(productId) && String(item.variant) === String(variantId);

const getOrCreateCart = async (customer) => {
    try {
        return await CustomerCart.findOneAndUpdate(
            { customer },
            { $setOnInsert: { customer, items: [], appliedMerges: [], revision: 0 } },
            { upsert: true, returnDocument: "after" }
        ).lean();
    } catch (error) {
        if (error.code === 11000) return CustomerCart.findOne({ customer }).lean();
        throw error;
    }
};

// Applies a change to the single cart document atomically, retrying on concurrent writes.
const mutateCart = async (customer, change) => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const cart = await getOrCreateCart(customer);
        const items = cart.items.map((item) => ({ ...item }));
        const result = (await change(items, cart)) || {};
        const update = { $set: { items, ...(result.set || {}) }, $inc: { revision: 1 } };
        const saved = await CustomerCart.findOneAndUpdate(
            { _id: cart._id, revision: cart.revision },
            update,
            { returnDocument: "after", runValidators: true }
        ).lean();
        if (saved) return { cart: saved, meta: result.meta };
    }
    throw new CartError(409, "Your cart was updated elsewhere. Please try again.", "CART_CONFLICT");
};

const locationOf = (req) => ({ lat: req.query.lat ?? req.body?.lat, lng: req.query.lng ?? req.body?.lng, platform: platformOf(req) });

// Website shoppers may fill the cart before choosing a deliverable location, so it
// falls back to total stock. Checkout still enforces the serving warehouse's stock.
const applyStock = async (catalog, location) => {
    if (location.platform === "website") {
        const area = await resolveWarehouse(location.lat, location.lng);
        if (area.enabled && !area.deliverable) return area;
    }
    return overlayWarehouseStock(catalog.variants, location);
};

const serializeCart = async (cart, location = {}) => {
    const catalog = await loadCatalog(cart.items.map((i) => i.product), cart.items.map((i) => i.variant), location.platform);
    const fulfillment = await applyStock(catalog, location);
    if (cart.items.length) {
        // Stock reserved by this customer's own unpaid order is still theirs to buy.
        const held = await Order.find({ customerId: cart.customer, orderStatus: "PENDING", inventoryState: "DEDUCTED" })
            .select("items.variantId items.quantity warehouse")
            .lean();
        for (const order of held) {
            if (fulfillment.warehouse?.id && String(order.warehouse || "") !== String(fulfillment.warehouse.id)) continue;
            for (const item of order.items) {
                const variant = catalog.variants.get(String(item.variantId));
                if (variant) variant.stock = (variant.stock || 0) + item.quantity;
            }
        }
    }
    let subtotal = 0;
    let mrpTotal = 0;
    let itemCount = 0;
    let tax = 0;

    const items = cart.items.map((item) => {
        const line = inspectLine(catalog, item.product, item.variant);
        const { product, variant } = line;
        const price = variant?.sellingPrice || 0;
        const mrp = variant?.mrp || 0;
        const overLimit = !line.issue && item.quantity > line.limit;
        const issue = line.issue || (overLimit ? limitIssue(line) : null);
        const available = !line.issue;
        const gstPercent = product?.gstPercent || 0;
        if (available) {
            subtotal += price * item.quantity;
            tax += (price * item.quantity * gstPercent) / 100;
            mrpTotal += mrp * item.quantity;
            itemCount += item.quantity;
        }
        return {
            itemId: item._id,
            productId: item.product,
            variantId: item.variant,
            name: product?.name || "Unavailable product",
            brand: product?.brand?.status === "ACTIVE" ? product.brand.name : "",
            image: primaryImage(variant?.images) || primaryImage(product?.images),
            variantName: variant?.name || "",
            packQuantity: variant?.quantity || 0,
            unit: variant?.unit || "",
            sku: variant?.sku || "",
            quantity: item.quantity,
            price,
            mrp,
            lineTotal: round(price * item.quantity),
            gstPercent,
            stock: line.stock || 0,
            maxQuantity: line.limit,
            available,
            issue,
        };
    });

    const config = checkoutConfig();
    const charges = itemCount ? chargesFor(toPaise(subtotal), config) : { delivery: 0, handling: 0 };
    const deliveryCharge = toRupees(charges.delivery);
    const handlingCharge = toRupees(charges.handling);
    const taxed = config.gstInclusive ? items.reduce((sum, i) => (i.available ? sum + i.lineTotal - i.lineTotal / (1 + i.gstPercent / 100) : sum), 0) : tax;

    return {
        items,
        totals: {
            itemCount,
            subtotal: round(subtotal),
            mrpTotal: round(mrpTotal),
            savings: round(Math.max(0, mrpTotal - subtotal)),
            tax: round(taxed),
            deliveryCharge,
            handlingCharge,
            grandTotal: round(subtotal + deliveryCharge + handlingCharge + (config.gstInclusive ? 0 : tax)),
        },
        charges: {
            deliveryCharge: config.deliveryCharge,
            freeDeliveryThreshold: config.freeDeliveryThreshold,
            handlingCharge: config.handlingCharge,
            taxInclusive: config.gstInclusive,
        },
    };
};

const handle = (fn) => async (req, res, next) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error instanceof CartError)
            return res.status(error.status).json({ success: false, message: error.message, code: error.code });
        next(error);
    }
};

const respond = async (res, cart, message, extra = {}, status = 200, location = {}) =>
    res.status(status).json({ success: true, message, data: { ...(await serializeCart(cart, location)), ...extra } });

const requireLine = async (productId, variantId, location = {}) => {
    const catalog = await loadCatalog([productId], [variantId], location.platform);
    await applyStock(catalog, location);
    const line = inspectLine(catalog, productId, variantId);
    if (line.issue) {
        const status = line.issue.code.endsWith("NOT_FOUND") ? 404 : 409;
        throw new CartError(status, line.issue.message, line.issue.code);
    }
    return line;
};

const assertQuantity = (line, quantity) => {
    if (quantity > line.limit) {
        const issue = limitIssue(line);
        throw new CartError(409, issue.message, issue.code);
    }
};

const findItem = (items, itemId) => {
    const index = items.findIndex((item) => String(item._id) === String(itemId));
    if (index < 0) throw new CartError(404, "Cart item not found", "CART_ITEM_NOT_FOUND");
    return index;
};

const getCart = handle(async (req, res) => {
    await respond(res, await getOrCreateCart(req.customer._id), "Cart loaded", {}, 200, locationOf(req));
});

const addCartItem = handle(async (req, res) => {
    const { productId, variantId, quantity = 1 } = req.body;
    const line = await requireLine(productId, variantId, locationOf(req));
    const { cart } = await mutateCart(req.customer._id, (items) => {
        const existing = items.find((item) => sameLine(item, productId, variantId));
        const next = (existing?.quantity || 0) + quantity;
        assertQuantity(line, next);
        if (existing) existing.quantity = next;
        else {
            if (items.length >= MAX_LINES) throw new CartError(409, "Your cart is full", "CART_FULL");
            items.push({ _id: new mongoose.Types.ObjectId(), product: productId, variant: variantId, quantity });
        }
    });
    await respond(res, cart, "Added to cart", {}, 201, locationOf(req));
});

const updateCartItem = handle(async (req, res) => {
    const { quantity } = req.body;
    const { cart } = await mutateCart(req.customer._id, async (items) => {
        const item = items[findItem(items, req.params.itemId)];
        if (quantity > item.quantity) assertQuantity(await requireLine(item.product, item.variant, locationOf(req)), quantity);
        item.quantity = quantity;
    });
    await respond(res, cart, "Cart updated", {}, 200, locationOf(req));
});

const removeCartItem = handle(async (req, res) => {
    const { cart } = await mutateCart(req.customer._id, (items) => {
        items.splice(findItem(items, req.params.itemId), 1);
    });
    await respond(res, cart, "Item removed", {}, 200, locationOf(req));
});

const clearCart = handle(async (req, res) => {
    const { cart } = await mutateCart(req.customer._id, (items) => {
        items.length = 0;
    });
    await respond(res, cart, "Cart cleared", {}, 200, locationOf(req));
});

const mergeCart = handle(async (req, res) => {
    const { items: incoming, mergeId } = req.body;
    const skipped = [];
    const grouped = new Map();

    for (const raw of incoming) {
        const productId = raw?.productId;
        const variantId = raw?.variantId;
        const quantity = raw?.quantity;
        if (!isId(productId) || !isId(variantId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
            skipped.push({
                productId: String(productId ?? ""),
                variantId: String(variantId ?? ""),
                code: "INVALID_ITEM",
                message: "An item in your cart could not be recognised",
            });
            continue;
        }
        const key = `${productId}:${variantId}`;
        const entry = grouped.get(key) || { productId, variantId, quantity: 0 };
        entry.quantity += quantity;
        grouped.set(key, entry);
    }

    const lines = [...grouped.values()];
    const catalog = await loadCatalog(lines.map((l) => l.productId), lines.map((l) => l.variantId), platformOf(req));

    const { cart, meta } = await mutateCart(req.customer._id, (items, current) => {
        const summary = { added: 0, combined: 0, adjusted: [], skipped: [...skipped], alreadyApplied: false };
        if (mergeId && current.appliedMerges.includes(mergeId)) {
            return { meta: { ...summary, skipped: [], alreadyApplied: true } };
        }

        for (const { productId, variantId, quantity } of lines) {
            const line = inspectLine(catalog, productId, variantId);
            if (line.issue) {
                skippedLine(summary, productId, variantId, line.issue);
                continue;
            }
            const existing = items.find((item) => sameLine(item, productId, variantId));
            const before = existing?.quantity || 0;
            const wanted = before + quantity;
            const next = Math.min(wanted, line.limit);

            if (next <= before) {
                skippedLine(summary, productId, variantId, limitIssue(line));
                continue;
            }
            if (!existing && items.length >= MAX_LINES) {
                skippedLine(summary, productId, variantId, { code: "CART_FULL", message: "Your cart is full" });
                continue;
            }
            if (existing) {
                existing.quantity = next;
                summary.combined += 1;
            } else {
                items.push({ _id: new mongoose.Types.ObjectId(), product: productId, variant: variantId, quantity: next });
                summary.added += 1;
            }
            if (next < wanted) {
                summary.adjusted.push({ productId, variantId, requested: wanted, quantity: next, ...limitIssue(line) });
            }
        }

        const set = mergeId ? { appliedMerges: [...current.appliedMerges, mergeId].slice(-20) } : {};
        return { set, meta: summary };
    });

    await respond(res, cart, "Cart merged", { summary: meta }, 200, locationOf(req));
});

function skippedLine(summary, productId, variantId, issue) {
    summary.skipped.push({ productId, variantId, ...issue });
}

module.exports = { getCart, addCartItem, updateCartItem, removeCartItem, clearCart, mergeCart };
