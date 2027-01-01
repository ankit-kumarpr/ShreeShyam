const crypto = require("crypto");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const Counter = require("../models/Counter");
const CustomerCart = require("../models/CustomerCart");
const CustomerAddress = require("../models/CustomerAddress");
const { checkoutConfig } = require("../config/checkout");
const { ApiError } = require("../utils/apiError");
const { withTransaction, withLockedTransaction } = require("../utils/transaction");
const { adminTransitions, canCustomerCancel, canRetryPayment, canCollectCod } = require("../constants/order");
const pricing = require("./pricing.service");
const inventory = require("./inventory.service");
const razorpay = require("./razorpay.service");

const { toPaise } = pricing;
const MAX_RETRIES = 5;

const log = (message, error) => console.error(`[${new Date().toISOString()}] ${message}:`, error?.message || error);

const entry = (status, { type = "ORDER", note = "", actor = "SYSTEM", actorId = null, actorName = "" } = {}) => ({
    type,
    status,
    note,
    actor,
    actorId,
    actorName,
    at: new Date(),
});

const customerActor = (customer) => ({ actor: "CUSTOMER", actorId: customer._id, actorName: customer.name });
const adminActor = (user) => ({ actor: "ADMIN", actorId: user._id, actorName: user.name });

const nextOrderNumber = async () => {
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    const day = ist.toISOString().slice(2, 10).replace(/-/g, "");
    const counter = await Counter.findOneAndUpdate(
        { _id: `order:${day}` },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: "after" }
    ).lean();
    return `SST${day}${String(counter.seq).padStart(5, "0")}`;
};

const paymentMethodsFor = (grandTotal) => {
    const config = checkoutConfig();
    const codLimit = config.codMaxAmount > 0 && grandTotal > config.codMaxAmount;
    return [
        {
            method: "RAZORPAY",
            available: razorpay.isConfigured() && grandTotal >= 1,
            reason: !razorpay.isConfigured()
                ? "Online payment is currently unavailable"
                : grandTotal < 1
                  ? "Online payment needs an amount of at least ₹1"
                  : "",
        },
        {
            method: "COD",
            available: config.codEnabled && !codLimit,
            reason: !config.codEnabled
                ? "Cash on Delivery is currently unavailable"
                : codLimit
                  ? `Cash on Delivery is available up to ₹${config.codMaxAmount}`
                  : "",
        },
    ];
};

const assertMethod = (method, grandTotal) => {
    const option = paymentMethodsFor(grandTotal).find((m) => m.method === method);
    if (!option?.available) throw new ApiError(400, option?.reason || "Unsupported payment method", "PAYMENT_METHOD_UNAVAILABLE");
};

const pricingOf = (order) => ({
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: order.subtotal,
    itemTotal: pricing.toRupees(toPaise(order.subtotal) - toPaise(order.productDiscount)),
    productDiscount: order.productDiscount,
    couponDiscount: order.couponDiscount,
    discountAmount: order.discountAmount,
    deliveryCharge: order.deliveryCharge,
    handlingCharge: order.handlingCharge,
    taxAmount: order.taxAmount,
    taxInclusive: order.taxInclusive,
    grandTotal: order.grandTotal,
    currency: order.currency,
});

const serializePayment = (payment, admin = false) => {
    if (!payment) return null;
    const base = {
        method: payment.method,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        gatewayMethod: payment.gatewayMethod,
        razorpayPaymentId: payment.razorpayPaymentId,
        paidAt: payment.paidAt,
        refund: payment.refund
            ? {
                  status: payment.refund.status === "PROCESSING" ? "REQUESTED" : payment.refund.status,
                  amount: payment.refund.amount,
                  requestedAt: payment.refund.requestedAt,
                  processedAt: payment.refund.processedAt,
                  ...(admin ? { razorpayRefundId: payment.refund.razorpayRefundId, error: payment.refund.error } : {}),
              }
            : null,
    };
    if (!admin) return base;
    return {
        ...base,
        id: payment._id,
        razorpayOrderId: payment.razorpayOrderId,
        gatewayStatus: payment.gatewayStatus,
        attempts: payment.attempts,
        retryCount: payment.retryCount,
        collectedByName: payment.collectedByName,
    };
};

const serializeOrder = (order, payment, { admin = false } = {}) => {
    const data = {
        id: order._id,
        orderNumber: order.orderNumber,
        items: order.items,
        deliveryAddress: order.deliveryAddressSnapshot,
        warehouseName: order.warehouseName || "",
        zoneName: order.zoneName || "",
        pricing: pricingOf(order),
        grandTotal: order.grandTotal,
        coupon: order.coupon ? { code: order.coupon.code, title: order.coupon.title } : null,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        payment: serializePayment(payment, admin),
        timeline: order.timeline.map((t) => ({
            type: t.type,
            status: t.status,
            note: t.note,
            actor: t.actor,
            at: t.at,
            ...(admin ? { actorName: t.actorName } : {}),
        })),
        cancellation: order.cancellation,
        paymentExpiresAt: order.orderStatus === "PENDING" ? order.reservationExpiresAt : null,
        paidAt: order.paidAt,
        deliveredAt: order.deliveredAt,
        deliveryCode: !admin && order.orderStatus === "OUT_FOR_DELIVERY" ? order.deliveryCode || null : undefined,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
    };
    if (admin) {
        return {
            ...data,
            customerId: order.customerId,
            placedFrom: order.placedFrom || "app",
            customer: order.customer,
            razorpayOrderId: order.razorpayOrderId,
            inventoryState: order.inventoryState,
            allowedTransitions: adminTransitions(order),
            canCollectCod: canCollectCod(order),
        };
    }
    return {
        ...data,
        canCancel: canCustomerCancel(order),
        canRetryPayment: canRetryPayment(order) && (payment?.retryCount || 0) < MAX_RETRIES,
    };
};

const serializeSummary = (order, { admin = false } = {}) => ({
    id: order._id,
    orderNumber: order.orderNumber,
    items: order.items.slice(0, 4).map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        productName: i.productName,
        productImage: i.productImage,
        variantName: i.variantName,
        quantity: i.quantity,
    })),
    lineCount: order.items.length,
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    grandTotal: order.grandTotal,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    createdAt: order.createdAt,
    ...(admin
        ? { customer: order.customer, customerId: order.customerId, placedFrom: order.placedFrom || "app" }
        : {
              canRetryPayment: canRetryPayment(order),
              deliveryCode: order.orderStatus === "OUT_FOR_DELIVERY" ? order.deliveryCode || null : null,
          }),
});

const loadOrder = async (filter) => {
    const order = await Order.findOne(filter).lean();
    if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
    const payment = await Payment.findOne({ orderId: order._id }).lean();
    return { order, payment };
};

const newDeliveryCode = () => String(crypto.randomInt(0, 10000)).padStart(4, "0");

const ensureDeliveryCode = async (order) => {
    if (!order || order.orderStatus !== "OUT_FOR_DELIVERY" || order.deliveryCode) return order;
    const updated = await Order.findOneAndUpdate(
        { _id: order._id, orderStatus: "OUT_FOR_DELIVERY", $or: [{ deliveryCode: null }, { deliveryCode: { $exists: false } }, { deliveryCode: "" }] },
        { $set: { deliveryCode: newDeliveryCode() } },
        { returnDocument: "after" }
    ).lean();
    return updated || Order.findById(order._id).lean();
};

const loadCustomerOrder = async (customerId, orderId) => {
    const loaded = await loadOrder({ _id: orderId, customerId });
    loaded.order = await ensureDeliveryCode(loaded.order);
    return loaded;
};

const ensureDeliveryCodes = async (orders) => Promise.all(orders.map((order) => ensureDeliveryCode(order)));

const previewCheckout = async (customer, couponCode, addressId, platform = "app") => {
    const cart = await CustomerCart.findOne({ customer: customer._id }).lean();
    const address = addressId
        ? await CustomerAddress.findOne({ _id: addressId, customer: customer._id }).lean()
        : await CustomerAddress.findOne({ customer: customer._id, isDefault: true }).lean();
    // Stock held by this customer's own unpaid order is freed when they check out again.
    const held = await Order.find({ customerId: customer._id, orderStatus: "PENDING", inventoryState: "DEDUCTED" })
        .select("items coupon warehouse")
        .lean();
    const quote = await pricing.buildQuote({
        cart,
        customerId: customer._id,
        couponCode,
        held,
        platform,
        lat: address?.latitude,
        lng: address?.longitude,
    });
    return {
        items: quote.items,
        pricing: quote.pricing,
        coupon: quote.coupon ? pricing.serializeCoupon(quote.coupon) : null,
        paymentMethods: paymentMethodsFor(quote.pricing.grandTotal),
    };
};

const checkoutInfo = (order, payment, customer) => ({
    keyId: razorpay.keyId(),
    razorpayOrderId: payment.razorpayOrderId,
    amount: payment.amountPaise,
    currency: "INR",
    name: process.env.STORE_NAME || "Shree Shyam Traders",
    description: `Order ${order.orderNumber}`,
    prefill: { name: customer.name, email: customer.email, contact: customer.phone },
    expiresAt: order.reservationExpiresAt,
});

const ensureGatewayOrder = async (order, payment) => {
    if (payment.razorpayOrderId) return payment;
    const created = await razorpay.createOrder({
        amountPaise: payment.amountPaise,
        receipt: order.orderNumber,
        notes: { orderId: String(order._id), orderNumber: order.orderNumber },
    });
    if (!created?.id || Number(created.amount) !== payment.amountPaise)
        throw new ApiError(502, "Payment gateway returned an unexpected response", "GATEWAY_ERROR");

    return withTransaction(async (session) => {
        const current = await Payment.findById(payment._id).session(session).lean();
        if (current.razorpayOrderId) return current;
        await Order.updateOne({ _id: order._id }, { $set: { razorpayOrderId: created.id } }, { session });
        return Payment.findByIdAndUpdate(
            payment._id,
            { $set: { razorpayOrderId: created.id, gatewayStatus: created.status || "created" } },
            { session, returnDocument: "after" }
        ).lean();
    });
};

// Cancels an order inside a transaction and releases its inventory and coupon once.
const cancelInSession = async (order, { by, reason, actor }, session) => {
    const inventoryState = await inventory.releaseOrderInventory(order, session);
    if (order.coupon?.couponId) await pricing.releaseCoupon(order.coupon.couponId, session);

    const set = {
        orderStatus: "CANCELLED",
        inventoryState,
        reservationExpiresAt: null,
        cancellation: { reason, by, at: new Date() },
    };
    const timeline = [entry("CANCELLED", { ...actor, note: reason })];

    if (order.paymentStatus === "PAID") {
        if (order.paymentMethod === "RAZORPAY") {
            await Payment.updateOne(
                { orderId: order._id, refund: null },
                { $set: { refund: { status: "REQUESTED", amount: order.grandTotal, reason: "Order cancelled", requestedAt: new Date() } } },
                { session }
            );
            timeline.push(entry("PAID", { type: "PAYMENT", note: "Refund requested" }));
        } else {
            set.paymentStatus = "REFUNDED";
            await Payment.updateOne(
                { orderId: order._id },
                {
                    $set: {
                        status: "REFUNDED",
                        refund: { status: "PROCESSED", amount: order.grandTotal, reason: "Cash returned on cancellation", requestedAt: new Date(), processedAt: new Date() },
                    },
                },
                { session }
            );
            timeline.push(entry("REFUNDED", { ...actor, type: "PAYMENT", note: "Cash returned" }));
        }
    }

    return Order.findByIdAndUpdate(
        order._id,
        { $set: set, $push: { timeline: { $each: timeline } } },
        { session, returnDocument: "after" }
    ).lean();
};

const cancelOrder = async (filter, { by, reason, actor, allowed }) => {
    const order = await withTransaction(async (session) => {
        const current = await Order.findOne(filter).session(session).lean();
        if (!current) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
        if (!allowed(current)) throw new ApiError(409, "This order can no longer be cancelled", "CANNOT_CANCEL");
        return cancelInSession(current, { by, reason, actor }, session);
    });
    if (order.paymentMethod === "RAZORPAY" && order.paymentStatus === "PAID") await processRefund(order._id);
    return loadOrder({ _id: order._id });
};

const hashRequest = ({ addressId, paymentMethod, couponCode }) =>
    crypto
        .createHash("sha256")
        .update(JSON.stringify([String(addressId), paymentMethod, String(couponCode || "").toUpperCase()]))
        .digest("hex");

const respondCheckout = async (orderId, customer, replayed) => {
    let { order, payment } = await loadOrder({ _id: orderId });
    let checkout = null;
    if (canRetryPayment(order)) {
        try {
            payment = await ensureGatewayOrder(order, payment);
        } catch (error) {
            // Nothing can be paid without a gateway order, so free the reservation.
            await cancelOrder(
                { _id: order._id },
                {
                    by: "SYSTEM",
                    reason: "Payment gateway unavailable",
                    actor: { actor: "SYSTEM" },
                    allowed: (o) => o.orderStatus === "PENDING" && !o.razorpayOrderId,
                }
            ).catch((e) => log("Could not release order after gateway failure", e));
            throw error;
        }
        order = { ...order, razorpayOrderId: payment.razorpayOrderId };
        checkout = checkoutInfo(order, payment, customer);
    }
    return { order: serializeOrder(order, payment), checkout, replayed };
};

const replay = (existing, hash, customer) => {
    if (existing.requestHash !== hash)
        throw new ApiError(409, "This checkout request was already used for a different order", "IDEMPOTENCY_CONFLICT");
    return respondCheckout(existing._id, customer, true);
};

// Settles any earlier unpaid online order of this customer before a new checkout.
const settlePreviousPending = async (customerId, idempotencyKey) => {
    const pending = await Order.find({
        customerId,
        orderStatus: "PENDING",
        paymentMethod: "RAZORPAY",
        idempotencyKey: { $ne: idempotencyKey },
    }).lean();
    for (const order of pending) {
        const settled = await reconcilePayment(order._id);
        if (settled.order.paymentStatus === "PAID")
            throw new ApiError(409, "Your previous payment was just confirmed", "PREVIOUS_ORDER_PAID", {
                orderId: order._id,
            });
        await cancelOrder(
            { _id: order._id },
            {
                by: "SYSTEM",
                reason: "Replaced by a new checkout",
                actor: { actor: "SYSTEM" },
                allowed: (o) => o.orderStatus === "PENDING",
            }
        ).catch((error) => {
            if (error.code !== "CANNOT_CANCEL") throw error;
        });
    }
};

const createCheckout = async (customer, input) => {
    const { addressId, paymentMethod, idempotencyKey, expectedGrandTotal, platform = "app" } = input;
    const couponCode = input.couponCode ? String(input.couponCode).trim().toUpperCase() : "";
    const customerId = customer._id;
    const requestHash = hashRequest({ addressId, paymentMethod, couponCode });

    const existing = await Order.findOne({ customerId, idempotencyKey }).lean();
    if (existing) return replay(existing, requestHash, customer);

    const address = await CustomerAddress.findOne({ _id: addressId, customer: customerId }).lean();
    if (!address) throw new ApiError(404, "Address not found", "ADDRESS_NOT_FOUND");

    const cart = await CustomerCart.findOne({ customer: customerId }).lean();
    if (!cart?.items.length) {
        const concurrent = await Order.findOne({ customerId, idempotencyKey }).lean();
        if (concurrent) return replay(concurrent, requestHash, customer);
        throw new ApiError(400, "Your cart is empty", "EMPTY_CART");
    }

    await settlePreviousPending(customerId, idempotencyKey);

    const orderNumber = await nextOrderNumber();
    const config = checkoutConfig();

    let result;
    try {
        result = await withLockedTransaction(`checkout:${customerId}`, async (session) => {
            const again = await Order.findOne({ customerId, idempotencyKey }).session(session).lean();
            if (again) return { existing: again };

            // Two different checkouts racing for the same customer: only the first wins.
            const raced = await Order.exists({ customerId, orderStatus: "PENDING", paymentMethod: "RAZORPAY" }).session(session);
            if (raced) throw new ApiError(409, "Another checkout is already in progress", "CHECKOUT_IN_PROGRESS");

            const currentCart = await CustomerCart.findOne({ customer: customerId }).session(session).lean();
            const fulfillment = await require("../services/fulfillment.service").requireDelivery(address.latitude, address.longitude);
            const quote = await pricing.buildQuote({
                cart: currentCart,
                customerId,
                couponCode,
                session,
                platform,
                lat: address.latitude,
                lng: address.longitude,
            });
            const { pricing: p } = quote;

            if (expectedGrandTotal !== undefined && toPaise(expectedGrandTotal) !== toPaise(p.grandTotal))
                throw new ApiError(409, "Prices in your cart have changed. Please review the updated total.", "PRICE_CHANGED", {
                    items: quote.items,
                    pricing: p,
                });

            assertMethod(paymentMethod, p.grandTotal);

            const cod = paymentMethod === "COD";
            await inventory.deductStock(quote.items, session, fulfillment.warehouse?.id || null, `Order ${orderNumber}`);
            if (quote.coupon) await pricing.consumeCoupon(quote.coupon, session);

            const actor = customerActor(customer);
            const [order] = await Order.create(
                [
                    {
                        orderNumber,
                        customerId,
                        customer: { customerCode: customer.customerId, name: customer.name, phone: customer.phone, email: customer.email },
                        items: quote.items,
                        deliveryAddressSnapshot: {
                            addressId: address._id,
                            ...Object.fromEntries(CustomerAddress.ADDRESS_FIELD_NAMES.map((k) => [k, address[k]])),
                        },
                        warehouse: fulfillment.warehouse?.id || null,
                        warehouseName: fulfillment.warehouse?.name || "",
                        zone: fulfillment.zone?.id || null,
                        zoneName: fulfillment.zone?.name || "",
                        subtotal: p.subtotal,
                        productDiscount: p.productDiscount,
                        couponDiscount: p.couponDiscount,
                        discountAmount: p.discountAmount,
                        deliveryCharge: p.deliveryCharge,
                        handlingCharge: p.handlingCharge,
                        taxAmount: p.taxAmount,
                        taxInclusive: p.taxInclusive,
                        grandTotal: p.grandTotal,
                        coupon: quote.coupon ? { couponId: quote.coupon._id, code: quote.coupon.code, title: quote.coupon.title } : null,
                        placedFrom: platform,
                        paymentMethod,
                        paymentStatus: "PENDING",
                        orderStatus: cod ? "CONFIRMED" : "PENDING",
                        inventoryState: "DEDUCTED",
                        reservationExpiresAt: cod ? null : new Date(Date.now() + config.reservationMinutes * 60 * 1000),
                        idempotencyKey,
                        requestHash,
                        timeline: cod
                            ? [entry("CONFIRMED", { ...actor, note: "Order placed with Cash on Delivery" })]
                            : [entry("PENDING", { ...actor, note: "Awaiting online payment" })],
                    },
                ],
                { session }
            );

            await Payment.create(
                [
                    {
                        orderId: order._id,
                        customerId,
                        method: paymentMethod,
                        amount: p.grandTotal,
                        amountPaise: toPaise(p.grandTotal),
                    },
                ],
                { session }
            );

            // Bumping the revision makes any concurrent cart edit retry.
            await CustomerCart.updateOne(
                { _id: currentCart._id },
                cod ? { $set: { items: [] }, $inc: { revision: 1 } } : { $inc: { revision: 1 } },
                { session }
            );
            return { orderId: order._id };
        });
    } catch (error) {
        if (error.code === 11000 && error.keyPattern?.idempotencyKey) {
            return replay(await Order.findOne({ customerId, idempotencyKey }).lean(), requestHash, customer);
        }
        throw error;
    }

    if (result.existing) return replay(result.existing, requestHash, customer);
    return respondCheckout(result.orderId, customer, false);
};

const removeOrderedFromCart = async (order, session) => {
    const cart = await CustomerCart.findOne({ customer: order.customerId }).session(session).lean();
    if (!cart?.items.length) return;
    const bought = new Map(order.items.map((i) => [`${i.productId}:${i.variantId}`, i.quantity]));
    const items = cart.items
        .map((line) => ({ ...line, quantity: line.quantity - (bought.get(`${line.product}:${line.variant}`) || 0) }))
        .filter((line) => line.quantity > 0);
    await CustomerCart.updateOne({ _id: cart._id }, { $set: { items }, $inc: { revision: 1 } }, { session });
};

// Applies a captured gateway payment exactly once.
const applyCapturedPayment = async (orderId, gatewayPayment, source) => {
    const outcome = await withTransaction(async (session) => {
        const order = await Order.findById(orderId).session(session).lean();
        const payment = await Payment.findOne({ orderId }).session(session).lean();
        if (!order || !payment) return { applied: false };
        if (payment.status === "PAID" || payment.status === "REFUNDED") return { applied: false };

        if (
            gatewayPayment.order_id !== payment.razorpayOrderId ||
            Number(gatewayPayment.amount) !== payment.amountPaise ||
            gatewayPayment.currency !== "INR"
        ) {
            throw new ApiError(409, "Payment details do not match this order", "PAYMENT_MISMATCH");
        }

        const now = new Date();
        const late = order.orderStatus !== "PENDING" || order.inventoryState !== "DEDUCTED";
        const paymentSet = {
            status: "PAID",
            razorpayPaymentId: gatewayPayment.id,
            gatewayMethod: gatewayPayment.method || "",
            gatewayStatus: gatewayPayment.status,
            paidAt: now,
        };
        const timeline = [entry("PAID", { type: "PAYMENT", actor: "GATEWAY", note: "Online payment verified" })];
        const orderSet = { paymentStatus: "PAID", paidAt: now };

        if (late) {
            paymentSet.refund = { status: "REQUESTED", amount: payment.amount, reason: "Payment received after the order was cancelled", requestedAt: now };
            timeline.push(entry("PAID", { type: "PAYMENT", note: "Payment arrived after cancellation. Refund requested." }));
        } else {
            await removeOrderedFromCart(order, session);
            Object.assign(orderSet, { orderStatus: "CONFIRMED", reservationExpiresAt: null });
            timeline.push(entry("CONFIRMED", { note: "Order confirmed" }));
        }

        await Payment.updateOne(
            { _id: payment._id },
            {
                $set: paymentSet,
                $push: { attempts: { razorpayPaymentId: gatewayPayment.id, status: "CAPTURED", source, at: now } },
            },
            { session }
        );
        await Order.updateOne({ _id: order._id }, { $set: orderSet, $push: { timeline: { $each: timeline } } }, { session });
        return { applied: true, late };
    });

    if (outcome.late) await processRefund(orderId);
    return outcome;
};

const recordFailure = async (orderId, { razorpayPaymentId = null, reason = "", source = "GATEWAY", cancelled = false }) =>
    withTransaction(async (session) => {
        const order = await Order.findById(orderId).session(session).lean();
        const payment = await Payment.findOne({ orderId }).session(session).lean();
        if (!order || !payment || order.orderStatus !== "PENDING") return;
        if (!["PENDING", "FAILED"].includes(payment.status)) return;
        if (razorpayPaymentId && payment.attempts.some((a) => a.razorpayPaymentId === razorpayPaymentId && a.status === "FAILED")) return;

        const status = cancelled ? payment.status : "FAILED";
        await Payment.updateOne(
            { _id: payment._id },
            {
                $set: { status, ...(razorpayPaymentId ? { gatewayStatus: "failed" } : {}) },
                $push: {
                    attempts: {
                        $each: [{ razorpayPaymentId, status: cancelled ? "CANCELLED" : "FAILED", reason: String(reason).slice(0, 200), source, at: new Date() }],
                        $slice: -30,
                    },
                },
            },
            { session }
        );
        if (status !== order.paymentStatus) {
            await Order.updateOne(
                { _id: order._id },
                {
                    $set: { paymentStatus: status },
                    $push: { timeline: entry(status, { type: "PAYMENT", actor: source === "CLIENT" ? "CUSTOMER" : "GATEWAY", note: String(reason || "Payment failed").slice(0, 200) }) },
                },
                { session }
            );
        }
    });

const settleGatewayPayment = async (orderId, gatewayPayment, source) => {
    let current = gatewayPayment;
    if (current.status === "authorized") {
        const payment = await Payment.findOne({ orderId }).lean();
        if (current.order_id !== payment.razorpayOrderId || Number(current.amount) !== payment.amountPaise)
            throw new ApiError(409, "Payment details do not match this order", "PAYMENT_MISMATCH");
        try {
            current = await razorpay.capturePayment(current.id, payment.amountPaise);
        } catch (error) {
            // Another request may have captured it at the same time.
            current = await razorpay.fetchPayment(current.id);
            if (current.status !== "captured") throw error;
        }
    }
    if (current.status === "captured") return applyCapturedPayment(orderId, current, source);
    if (current.status === "failed")
        return recordFailure(orderId, { razorpayPaymentId: current.id, reason: current.error_description || "Payment failed", source });
    return null;
};

// Asks Razorpay for the true state of an order's payments.
const reconcilePayment = async (orderId, source = "GATEWAY") => {
    const loaded = await loadOrder({ _id: orderId });
    const { payment } = loaded;
    if (payment?.method !== "RAZORPAY" || !payment.razorpayOrderId || ["PAID", "REFUNDED"].includes(payment.status)) return loaded;

    const attempts = await razorpay.fetchOrderPayments(payment.razorpayOrderId);
    const success = attempts.find((a) => a.status === "captured") || attempts.find((a) => a.status === "authorized");
    if (success) await settleGatewayPayment(orderId, success, source);
    else {
        const latest = [...attempts].sort((a, b) => (b.created_at || 0) - (a.created_at || 0))[0];
        if (latest?.status === "failed") await settleGatewayPayment(orderId, latest, source);
    }
    return loadOrder({ _id: orderId });
};

const verifyPayment = async (customer, orderId, body) => {
    const { order, payment } = await loadCustomerOrder(customer._id, orderId);
    if (order.paymentMethod !== "RAZORPAY" || !payment?.razorpayOrderId)
        throw new ApiError(400, "This order has no online payment", "NO_ONLINE_PAYMENT");

    const { razorpay_order_id: gatewayOrderId, razorpay_payment_id: gatewayPaymentId, razorpay_signature: signature } = body;
    if (gatewayOrderId !== payment.razorpayOrderId || !razorpay.verifyPaymentSignature(payment.razorpayOrderId, gatewayPaymentId, signature))
        throw new ApiError(400, "Payment verification failed", "INVALID_SIGNATURE");

    if (!["PAID", "REFUNDED"].includes(payment.status)) {
        const gatewayPayment = await razorpay.fetchPayment(gatewayPaymentId);
        await settleGatewayPayment(order._id, gatewayPayment, "GATEWAY");
    }
    return loadOrder({ _id: order._id });
};

const reportPaymentOutcome = async (customer, orderId, { outcome, reason }) => {
    const { order } = await loadCustomerOrder(customer._id, orderId);
    if (order.paymentMethod !== "RAZORPAY") throw new ApiError(400, "This order has no online payment", "NO_ONLINE_PAYMENT");

    // The gateway is checked first in case the payment actually went through.
    const reconciled = await reconcilePayment(order._id);
    if (reconciled.order.orderStatus === "PENDING" && reconciled.order.paymentStatus !== "PAID") {
        await recordFailure(order._id, {
            reason: reason || (outcome === "CANCELLED" ? "Payment cancelled by customer" : "Payment failed"),
            source: "CLIENT",
            cancelled: outcome === "CANCELLED",
        });
    }
    return loadOrder({ _id: order._id });
};

const expireOrder = (orderId) =>
    cancelOrder(
        { _id: orderId },
        {
            by: "SYSTEM",
            reason: "Payment was not completed in time",
            actor: { actor: "SYSTEM" },
            allowed: (o) => o.orderStatus === "PENDING" && o.reservationExpiresAt && new Date(o.reservationExpiresAt) <= new Date(),
        }
    ).catch((error) => {
        if (error.code !== "CANNOT_CANCEL") throw error;
        return loadOrder({ _id: orderId });
    });

const retryPayment = async (customer, orderId) => {
    let { order, payment } = await loadCustomerOrder(customer._id, orderId);
    if (order.paymentMethod !== "RAZORPAY") throw new ApiError(400, "This order has no online payment", "NO_ONLINE_PAYMENT");

    ({ order, payment } = await reconcilePayment(order._id));
    if (order.paymentStatus === "PAID") return { order: serializeOrder(order, payment), checkout: null };

    if (order.orderStatus === "PENDING" && order.reservationExpiresAt && new Date(order.reservationExpiresAt) <= new Date()) {
        await expireOrder(order._id);
        throw new ApiError(409, "The payment window for this order has expired. Please place a new order.", "PAYMENT_EXPIRED");
    }
    if (!canRetryPayment(order)) throw new ApiError(409, "Payment cannot be retried for this order", "CANNOT_RETRY");
    if (payment.retryCount >= MAX_RETRIES) throw new ApiError(409, "Too many payment attempts. Please place a new order.", "RETRY_LIMIT");

    payment = await ensureGatewayOrder(order, payment);
    await withTransaction(async (session) => {
        const updated = await Payment.findOneAndUpdate(
            { _id: payment._id, status: { $in: ["PENDING", "FAILED"] }, retryCount: { $lt: MAX_RETRIES } },
            { $set: { status: "PENDING" }, $inc: { retryCount: 1 } },
            { session }
        );
        if (!updated) throw new ApiError(409, "Payment cannot be retried for this order", "CANNOT_RETRY");
        const res = await Order.updateOne(
            { _id: order._id, orderStatus: "PENDING" },
            { $set: { paymentStatus: "PENDING" } },
            { session }
        );
        if (!res.matchedCount) throw new ApiError(409, "Payment cannot be retried for this order", "CANNOT_RETRY");
    });

    ({ order, payment } = await loadOrder({ _id: order._id }));
    return { order: serializeOrder(order, payment), checkout: checkoutInfo(order, payment, customer) };
};

const getPaymentStatus = async (customer, orderId) => {
    let { order, payment } = await loadCustomerOrder(customer._id, orderId);
    if (order.paymentMethod === "RAZORPAY" && order.orderStatus === "PENDING") {
        try {
            ({ order, payment } = await reconcilePayment(order._id));
        } catch (error) {
            if (error.code !== "GATEWAY_ERROR" && error.code !== "GATEWAY_UNAVAILABLE") throw error;
        }
        if (order.orderStatus === "PENDING" && order.reservationExpiresAt && new Date(order.reservationExpiresAt) <= new Date())
            ({ order, payment } = await expireOrder(order._id));
    }
    return { order, payment };
};

const cancelByCustomer = async (customer, orderId, reason) => {
    const { order } = await loadCustomerOrder(customer._id, orderId);
    if (order.paymentMethod === "RAZORPAY" && order.orderStatus === "PENDING") await reconcilePayment(order._id);
    return cancelOrder(
        { _id: order._id, customerId: customer._id },
        { by: "CUSTOMER", reason: reason || "Cancelled by customer", actor: customerActor(customer), allowed: canCustomerCancel }
    );
};

const updateStatusByAdmin = async (user, orderId, status, note, deliveryCode) => {
    const actor = adminActor(user);
    if (status === "CANCELLED") {
        const { order } = await loadOrder({ _id: orderId });
        if (order.paymentMethod === "RAZORPAY" && order.orderStatus === "PENDING") await reconcilePayment(order._id);
        return cancelOrder(
            { _id: orderId },
            { by: "ADMIN", reason: note || "Cancelled by store", actor, allowed: (o) => adminTransitions(o).includes("CANCELLED") }
        );
    }

    await withTransaction(async (session) => {
        const order = await Order.findById(orderId).session(session).lean();
        if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
        if (!adminTransitions(order).includes(status)) {
            const unpaid = order.paymentMethod === "RAZORPAY" && order.paymentStatus !== "PAID" && order.orderStatus === "PENDING";
            throw new ApiError(
                409,
                unpaid ? "An online order is confirmed only after the payment is verified" : `Cannot change order from ${order.orderStatus} to ${status}`,
                "INVALID_TRANSITION"
            );
        }
        const set = { orderStatus: status };
        if (status === "OUT_FOR_DELIVERY") set.deliveryCode = order.deliveryCode || newDeliveryCode();
        if (status === "DELIVERED") {
            const code = String(deliveryCode || "").trim();
            if (!/^\d{4}$/.test(code)) throw new ApiError(400, "Enter the 4 digit delivery code", "DELIVERY_CODE_REQUIRED");
            if (!order.deliveryCode) throw new ApiError(409, "Delivery code is not ready yet", "DELIVERY_CODE_MISSING");
            if (code !== order.deliveryCode) throw new ApiError(409, "Delivery code is wrong", "DELIVERY_CODE_WRONG");
            set.deliveredAt = new Date();
        }
        await Order.updateOne({ _id: order._id }, { $set: set, $push: { timeline: entry(status, { ...actor, note: note || "" }) } }, { session });
    });
    return loadOrder({ _id: orderId });
};

const collectCod = async (user, orderId, note) => {
    await withTransaction(async (session) => {
        const order = await Order.findById(orderId).session(session).lean();
        if (!order) throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
        if (order.paymentMethod !== "COD")
            throw new ApiError(409, "Online payments can only be confirmed by the payment gateway", "NOT_COD");
        if (!canCollectCod(order))
            throw new ApiError(409, "Cash can be marked collected only for an unpaid order that is out for delivery or delivered", "CANNOT_COLLECT");
        const now = new Date();
        await Order.updateOne(
            { _id: order._id },
            {
                $set: { paymentStatus: "PAID", paidAt: now },
                $push: { timeline: entry("PAID", { ...adminActor(user), type: "PAYMENT", note: note || "Cash collected" }) },
            },
            { session }
        );
        await Payment.updateOne(
            { orderId: order._id },
            { $set: { status: "PAID", paidAt: now, collectedBy: user._id, collectedByName: user.name } },
            { session }
        );
    });
    return loadOrder({ _id: orderId });
};

const applyRefundState = async (paymentId, refund) =>
    withTransaction(async (session) => {
        const payment = await Payment.findById(paymentId).session(session).lean();
        if (!payment?.refund || payment.status === "REFUNDED") return;
        const state = refund.status === "processed" ? "PROCESSED" : refund.status === "failed" ? "FAILED" : "PENDING";
        const set = {
            "refund.status": state,
            "refund.razorpayRefundId": refund.id,
            "refund.lockedAt": null,
            "refund.error": state === "FAILED" ? "Refund failed at the payment gateway" : "",
        };
        if (state === "PROCESSED") {
            set.status = "REFUNDED";
            set["refund.processedAt"] = new Date();
            await Order.updateOne(
                { _id: payment.orderId },
                {
                    $set: { paymentStatus: "REFUNDED" },
                    $push: { timeline: entry("REFUNDED", { type: "PAYMENT", actor: "GATEWAY", note: "Refund processed" }) },
                },
                { session }
            );
        }
        await Payment.updateOne({ _id: payment._id }, { $set: set }, { session });
    });

const processRefund = async (orderId) => {
    const stale = new Date(Date.now() - 5 * 60 * 1000);
    const payment = await Payment.findOneAndUpdate(
        {
            orderId,
            method: "RAZORPAY",
            $or: [{ "refund.status": "REQUESTED" }, { "refund.status": "PROCESSING", "refund.lockedAt": { $lt: stale } }],
        },
        { $set: { "refund.status": "PROCESSING", "refund.lockedAt": new Date() } },
        { returnDocument: "after" }
    ).lean();
    if (!payment) return;

    try {
        // Reuse a refund that may already exist if a previous attempt lost its response.
        const existing = (await razorpay.fetchRefunds(payment.razorpayPaymentId)).find((r) => r.status !== "failed");
        const order = await Order.findById(orderId).select("orderNumber").lean();
        const refund = existing || (await razorpay.refundPayment(payment.razorpayPaymentId, payment.amountPaise, `RF${order.orderNumber}`));
        await applyRefundState(payment._id, refund);
    } catch (error) {
        log(`Refund for order ${orderId} failed`, error);
        await Payment.updateOne(
            { _id: payment._id, "refund.status": "PROCESSING" },
            { $set: { "refund.status": "REQUESTED", "refund.lockedAt": null, "refund.error": error.detail || error.message } }
        );
    }
};

const runMaintenance = async () => {
    const expired = await Order.find({ orderStatus: "PENDING", inventoryState: "DEDUCTED", reservationExpiresAt: { $lte: new Date() } })
        .select("_id")
        .limit(50)
        .lean();
    for (const { _id } of expired) {
        try {
            const { order } = await reconcilePayment(_id);
            if (order.orderStatus === "PENDING") await expireOrder(_id);
        } catch (error) {
            log(`Could not expire order ${_id}`, error);
        }
    }

    const refunds = await Payment.find({ method: "RAZORPAY", "refund.status": { $in: ["REQUESTED", "PROCESSING", "PENDING"] } })
        .limit(50)
        .lean();
    for (const payment of refunds) {
        try {
            if (payment.refund.status === "PENDING") {
                const list = await razorpay.fetchRefunds(payment.razorpayPaymentId);
                const match = list.find((r) => r.id === payment.refund.razorpayRefundId);
                if (match && match.status !== "pending") await applyRefundState(payment._id, match);
            } else {
                await processRefund(payment.orderId);
            }
        } catch (error) {
            log(`Could not sync refund for order ${payment.orderId}`, error);
        }
    }
};

module.exports = {
    previewCheckout,
    createCheckout,
    verifyPayment,
    reportPaymentOutcome,
    retryPayment,
    getPaymentStatus,
    cancelByCustomer,
    updateStatusByAdmin,
    collectCod,
    reconcilePayment,
    settleGatewayPayment,
    applyRefundState,
    processRefund,
    runMaintenance,
    loadOrder,
    loadCustomerOrder,
    ensureDeliveryCodes,
    serializeOrder,
    serializeSummary,
    serializePayment,
};
