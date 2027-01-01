// Runs checkout, payment and order APIs against a throwaway database.
// Razorpay network calls are stubbed here only; signature checks use the real implementation.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const TEST_DB = `sst_order_test_${Date.now()}`;
const url = new URL(process.env.MONGOURL);
url.pathname = `/${TEST_DB}`;
process.env.MONGOURL = url.toString();
process.env.RAZORPAY_KEY_ID = "rzp_test_stub";
process.env.RAZORPAY_KEY_SECRET = "stub_key_secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "stub_webhook_secret";
process.env.DELIVERY_CHARGE = "20";
process.env.HANDLING_CHARGE = "5";
process.env.FREE_DELIVERY_THRESHOLD = "0";
process.env.GST_INCLUSIVE = "false";
process.env.COD_ENABLED = "true";
process.env.COD_MAX_AMOUNT = "0";

const assert = require("node:assert/strict");
const crypto = require("crypto");
const mongoose = require("mongoose");
const app = require("../app");
const Customer = require("../models/Customer");
const CustomerCart = require("../models/CustomerCart");
const CustomerAddress = require("../models/CustomerAddress");
const Category = require("../models/Category");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const WebhookEvent = require("../models/WebhookEvent");
const User = require("../models/User");
const razorpay = require("../services/razorpay.service");
const orders = require("../services/order.service");
const { generateAccessToken } = require("../utils/tokenUtils");

const gateway = { orders: new Map(), payments: new Map(), refunds: new Map(), seq: 0 };
const gid = (p) => `${p}_stub${++gateway.seq}`;
razorpay.createOrder = async ({ amountPaise, receipt }) => {
    const o = { id: gid("order"), amount: amountPaise, currency: "INR", receipt, status: "created" };
    gateway.orders.set(o.id, o);
    return o;
};
razorpay.fetchOrderPayments = async (id) => [...gateway.payments.values()].filter((p) => p.order_id === id);
razorpay.fetchPayment = async (id) => ({ ...gateway.payments.get(id) });
razorpay.capturePayment = async (id) => {
    const p = gateway.payments.get(id);
    p.status = "captured";
    return { ...p };
};
razorpay.refundPayment = async (paymentId, amount) => {
    const r = { id: gid("rfnd"), payment_id: paymentId, amount, status: "processed" };
    gateway.refunds.set(r.id, r);
    return r;
};
razorpay.fetchRefunds = async (paymentId) => [...gateway.refunds.values()].filter((r) => r.payment_id === paymentId);

const pay = (orderId, status = "captured", amount) => {
    const o = gateway.orders.get(orderId);
    const p = { id: gid("pay"), order_id: orderId, amount: amount ?? o.amount, currency: "INR", status, method: "upi", created_at: gateway.seq, error_description: status === "failed" ? "Bank declined" : undefined };
    gateway.payments.set(p.id, p);
    return p;
};
const sign = (secret, data) => crypto.createHmac("sha256", secret).update(data).digest("hex");
const callback = (p) => ({
    razorpay_order_id: p.order_id,
    razorpay_payment_id: p.id,
    razorpay_signature: sign(process.env.RAZORPAY_KEY_SECRET, `${p.order_id}|${p.id}`),
});

let base;
let passed = 0;

const call = async (method, route, body, token) => {
    const res = await fetch(`${base}${route}`, {
        method,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
};

const webhook = async (event, entity, eventId = gid("evt"), secret = process.env.RAZORPAY_WEBHOOK_SECRET) => {
    const raw = JSON.stringify({ event, payload: { payment: { entity } } });
    const res = await fetch(`${base}/payments/razorpay/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-razorpay-signature": sign(secret, raw), "x-razorpay-event-id": eventId },
        body: raw,
    });
    return { status: res.status, body: await res.json() };
};

const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
};

const addressBody = {
    fullName: "Asha Verma",
    phone: "+91 98765 43210",
    houseNumber: "12B",
    street: "Palm Residency",
    area: "Koramangala",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560034",
    landmark: "Near park",
    type: "HOME",
};

let n = 0;
const makeCustomer = async () => {
    n += 1;
    const c = await Customer.create({ customerId: `T${n}`, name: `Customer ${n}`, phone: `98765000${String(n).padStart(2, "0")}`, email: `c${n}@example.com`, accountStatus: "ACTIVE" });
    const token = generateAccessToken(c._id, "CUSTOMER");
    const a = await call("POST", "/customers/addresses", addressBody, token);
    assert.equal(a.status, 201, JSON.stringify(a.body));
    return { id: c._id, token, addressId: a.body.data.id };
};

const fillCart = (customer, lines) =>
    CustomerCart.findOneAndUpdate(
        { customer: customer.id },
        { $set: { items: lines.map(([v, quantity]) => ({ product: v.product, variant: v._id, quantity })) }, $inc: { revision: 1 } },
        { upsert: true }
    );

let k = 0;
const checkout = (customer, paymentMethod = "COD", extra = {}) =>
    call("POST", "/orders/checkout", { addressId: customer.addressId, paymentMethod, idempotencyKey: `key-${Date.now()}-${++k}`, ...extra }, customer.token);

const stockOf = async (v) => (await ProductVariant.findById(v._id).lean()).stock;

const run = async () => {
    await mongoose.connection.asPromise();
    assert.equal(mongoose.connection.name, TEST_DB);
    await Promise.all([Customer, CustomerCart, CustomerAddress, Order, Payment, WebhookEvent, Coupon, ProductVariant, User].map((m) => m.init()));
    const server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api/v1`;

    try {
        const category = await Category.create({ name: "Test", slug: "test" });
        let sku = 0;
        const product = async (name, extra = {}, vExtra = {}) => {
            const p = await Product.create({ name, slug: name.toLowerCase().replace(/\s/g, "-"), category: category._id, status: "ACTIVE", productType: "VARIABLE", ...extra });
            return ProductVariant.create({ product: p._id, name: "1 KG", quantity: 1, unit: "KG", sku: `O${++sku}`, mrp: 100, sellingPrice: 80, stock: 50, maxOrderQty: 10, ...vExtra });
        };
        const rice = await product("Rice", { gstPercent: 5 });
        const dal = await product("Dal");

        const adminUser = await User.create({ name: "Admin", email: "a@example.com", phone: "9000000001", password: "Admin@123", userType: "ADMIN", isSuperAdmin: true, address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" } });
        const admin = generateAccessToken(adminUser._id, "ADMIN");
        const staffUser = await User.create({ name: "Staff", email: "s@example.com", phone: "9000000002", password: "Staff@123", userType: "EMPLOYEE", isSuperAdmin: false, permissionOverrides: { grant: ["orders.view"] }, address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" } });
        const staff = generateAccessToken(staffUser._id, "EMPLOYEE");

        const asha = await makeCustomer();
        const ravi = await makeCustomer();

        await check("address create, validate, edit, default and delete", async () => {
            const list = await call("GET", "/customers/addresses", undefined, asha.token);
            assert.equal(list.body.data[0].phone, "9876543210");
            assert.equal(list.body.data[0].isDefault, true);
            assert.equal((await call("POST", "/customers/addresses", { ...addressBody, pincode: "012345" }, asha.token)).status, 400);
            assert.equal((await call("POST", "/customers/addresses", { ...addressBody, phone: "12345" }, asha.token)).status, 400);
            assert.equal((await call("POST", "/customers/addresses", { ...addressBody, area: "" }, asha.token)).status, 400);
            assert.equal((await call("POST", "/customers/addresses", { ...addressBody, type: "SHOP" }, asha.token)).status, 400);

            const work = await call("POST", "/customers/addresses", { ...addressBody, type: "WORK", landmark: undefined }, asha.token);
            assert.equal(work.status, 201);
            assert.equal(work.body.data.isDefault, false);
            const id = work.body.data.id;
            const edited = await call("PATCH", `/customers/addresses/${id}`, { city: "Mysuru" }, asha.token);
            assert.equal(edited.body.data.city, "Mysuru");
            assert.equal((await call("GET", `/customers/addresses/${id}`, undefined, asha.token)).body.data.city, "Mysuru");
            assert.equal((await call("PATCH", `/customers/addresses/${id}/default`, undefined, asha.token)).body.data.isDefault, true);
            const after = (await call("GET", "/customers/addresses", undefined, asha.token)).body.data;
            assert.equal(after.filter((a) => a.isDefault).length, 1);
            const del = await call("DELETE", `/customers/addresses/${id}`, undefined, asha.token);
            assert.equal(del.body.data.defaultAddressId, asha.addressId);
            assert.equal((await call("GET", `/customers/addresses/${id}`, undefined, asha.token)).status, 404);
        });

        await check("addresses are private to their owner", async () => {
            for (const [m, suffix, body] of [["GET", ""], ["PATCH", "", { city: "Pune" }], ["DELETE", ""], ["PATCH", "/default"]]) {
                assert.equal((await call(m, `/customers/addresses/${asha.addressId}${suffix}`, body, ravi.token)).status, 404);
            }
            assert.equal((await call("GET", "/customers/addresses")).status, 401);
        });

        await check("checkout rejects empty cart and other customer's address", async () => {
            assert.equal((await checkout(asha)).body.code, "EMPTY_CART");
            await fillCart(asha, [[rice, 2], [dal, 1]]);
            assert.equal((await checkout(asha, "COD", { addressId: ravi.addressId })).status, 404);
            assert.equal((await checkout(asha, "WALLET")).status, 400);
        });

        await check("preview computes price breakdown on the server", async () => {
            const r = await call("POST", "/orders/checkout/preview", {}, asha.token);
            assert.equal(r.status, 200, JSON.stringify(r.body));
            const p = r.body.data.pricing;
            assert.equal(p.subtotal, 300);
            assert.equal(p.productDiscount, 60);
            assert.equal(p.taxAmount, 8);
            assert.equal(p.deliveryCharge, 20);
            assert.equal(p.handlingCharge, 5);
            assert.equal(p.grandTotal, 273);
            assert.deepEqual(r.body.data.paymentMethods.map((m) => m.method), ["RAZORPAY", "COD"]);
        });

        await check("invalid product, variant and stock are rejected", async () => {
            const gone = await product("Gone");
            await fillCart(ravi, [[gone, 1]]);
            await Product.deleteOne({ _id: gone.product });
            assert.equal((await checkout(ravi)).body.code, "PRODUCT_NOT_FOUND");

            await CustomerCart.updateOne({ customer: ravi.id }, { $set: { items: [{ product: rice.product, variant: dal._id, quantity: 1 }] } });
            assert.equal((await checkout(ravi)).body.code, "VARIANT_NOT_FOUND");

            const off = await product("Off", {}, { status: "INACTIVE" });
            await fillCart(ravi, [[off, 1]]);
            assert.equal((await checkout(ravi)).body.code, "VARIANT_INACTIVE");

            const low = await product("Low", {}, { stock: 2 });
            await fillCart(ravi, [[low, 3]]);
            assert.equal((await checkout(ravi)).body.code, "INSUFFICIENT_STOCK");

            const capped = await product("Capped", {}, { maxOrderQty: 2 });
            await fillCart(ravi, [[capped, 3]]);
            assert.equal((await checkout(ravi)).body.code, "MAX_QUANTITY");
        });

        await check("price change is detected and client totals are ignored", async () => {
            await ProductVariant.updateOne({ _id: dal._id }, { sellingPrice: 90 });
            const r = await checkout(asha, "COD", { expectedGrandTotal: 273 });
            assert.equal(r.status, 409);
            assert.equal(r.body.code, "PRICE_CHANGED");
            assert.equal(r.body.data.pricing.grandTotal, 283);
            await ProductVariant.updateOne({ _id: dal._id }, { sellingPrice: 80 });
        });

        let cod;
        await check("COD order is confirmed with pending payment and is idempotent", async () => {
            const before = gateway.orders.size;
            const body = { addressId: asha.addressId, paymentMethod: "COD", idempotencyKey: "cod-key-0001", expectedGrandTotal: 273, grandTotal: 1 };
            const [a, b] = await Promise.all([call("POST", "/orders/checkout", body, asha.token), call("POST", "/orders/checkout", body, asha.token)]);
            assert.ok([a.status, b.status].every((s) => s === 200 || s === 201), JSON.stringify([a.body, b.body]));
            assert.equal(a.body.data.order.id, b.body.data.order.id);
            cod = a.body.data.order;
            assert.equal(cod.orderStatus, "CONFIRMED");
            assert.equal(cod.paymentStatus, "PENDING");
            assert.equal(cod.paymentMethod, "COD");
            assert.equal(cod.grandTotal, 273);
            assert.equal(a.body.data.checkout, null);
            assert.equal(gateway.orders.size, before);
            assert.equal(await stockOf(rice), 48);
            assert.equal((await CustomerCart.findOne({ customer: asha.id }).lean()).items.length, 0);
            const again = await call("POST", "/orders/checkout", body, asha.token);
            assert.equal(again.body.data.replayed, true);
            assert.equal((await call("POST", "/orders/checkout", { ...body, paymentMethod: "RAZORPAY" }, asha.token)).body.code, "IDEMPOTENCY_CONFLICT");
        });

        await check("order keeps product and address snapshots", async () => {
            await call("PATCH", `/customers/addresses/${asha.addressId}`, { city: "Pune" }, asha.token);
            await Product.updateOne({ _id: rice.product }, { name: "Renamed" });
            const r = (await call("GET", `/orders/${cod.id}`, undefined, asha.token)).body.data;
            assert.equal(r.deliveryAddress.city, "Bengaluru");
            assert.equal(r.items[0].productName, "Rice");
            await Product.updateOne({ _id: rice.product }, { name: "Rice" });
        });

        await check("customers only see their own orders", async () => {
            assert.equal((await call("GET", `/orders/${cod.id}`, undefined, ravi.token)).status, 404);
            assert.equal((await call("POST", `/orders/${cod.id}/cancel`, {}, ravi.token)).status, 404);
            assert.equal((await call("GET", `/orders/${cod.id}/payment-status`, undefined, ravi.token)).status, 404);
            const mine = await call("GET", "/orders/my-orders", undefined, asha.token);
            assert.equal(mine.body.pagination.total, 1);
            assert.equal((await call("GET", "/orders/my-orders", undefined, ravi.token)).body.pagination.total, 0);
        });

        await check("concurrent checkouts cannot oversell", async () => {
            const last = await product("Last", {}, { stock: 1 });
            const buyers = await Promise.all([makeCustomer(), makeCustomer(), makeCustomer()]);
            await Promise.all(buyers.map((b) => fillCart(b, [[last, 1]])));
            const results = await Promise.all(buyers.map((b) => checkout(b)));
            assert.equal(results.filter((r) => r.status === 201).length, 1, JSON.stringify(results.map((r) => r.body)));
            assert.equal(await stockOf(last), 0);

            const same = await makeCustomer();
            await fillCart(same, [[dal, 1]]);
            const dup = await Promise.all([checkout(same), checkout(same)]);
            assert.equal(dup.filter((r) => r.status === 201).length, 1, JSON.stringify(dup.map((r) => r.body)));
        });

        await check("coupon discount is applied and released on cancellation", async () => {
            const coupon = await Coupon.create({ code: "TEN", title: "Ten", discountType: "PERCENT", discountValue: 10, maxDiscountAmount: 50, minOrderAmount: 100 });
            const c = await makeCustomer();
            await fillCart(c, [[rice, 2]]);
            assert.equal((await call("GET", "/customers/coupons", undefined, c.token)).body.data.length, 1);
            const v = await call("POST", "/customers/coupons/validate", { code: "ten" }, c.token);
            assert.equal(v.body.data.pricing.couponDiscount, 16);
            assert.equal(v.body.data.pricing.taxAmount, 7.2);
            const r = await checkout(c, "COD", { couponCode: "TEN" });
            assert.equal(r.body.data.order.grandTotal, 176.2);
            assert.equal((await Coupon.findById(coupon._id)).usedCount, 1);
            await fillCart(c, [[rice, 2]]);
            assert.equal((await checkout(c, "COD", { couponCode: "TEN" })).body.code, "INVALID_COUPON");
            await call("POST", `/orders/${r.body.data.order.id}/cancel`, {}, c.token);
            assert.equal((await Coupon.findById(coupon._id)).usedCount, 0);
        });

        await check("customer cancellation restores stock once", async () => {
            const before = await stockOf(rice);
            const [a, b] = await Promise.all([
                call("POST", `/orders/${cod.id}/cancel`, { reason: "Changed mind" }, asha.token),
                call("POST", `/orders/${cod.id}/cancel`, { reason: "Changed mind" }, asha.token),
            ]);
            assert.deepEqual([a.status, b.status].sort(), [200, 409]);
            assert.equal(await stockOf(rice), before + 2);
        });

        let online;
        await check("Razorpay order uses server amount and stays pending", async () => {
            await fillCart(asha, [[dal, 2]]);
            const before = await stockOf(dal);
            const r = await checkout(asha, "RAZORPAY");
            assert.equal(r.status, 201, JSON.stringify(r.body));
            online = r.body.data;
            assert.equal(online.order.orderStatus, "PENDING");
            assert.equal(online.order.paymentStatus, "PENDING");
            assert.equal(online.checkout.amount, 18500);
            assert.equal(online.checkout.currency, "INR");
            assert.equal(gateway.orders.get(online.checkout.razorpayOrderId).amount, 18500);
            assert.ok(!JSON.stringify(r.body).includes(process.env.RAZORPAY_KEY_SECRET));
            assert.equal(await stockOf(dal), before - 2);
            assert.equal((await CustomerCart.findOne({ customer: asha.id }).lean()).items.length, 1);
            const cart = await call("GET", "/customers/cart", undefined, asha.token);
            assert.equal(cart.body.data.items[0].stock, before);
        });

        await check("admin cannot confirm or mark an unpaid online order paid", async () => {
            assert.equal((await call("PATCH", `/admin/orders/${online.order.id}/status`, { status: "CONFIRMED" }, admin)).status, 409);
            assert.equal((await call("POST", `/admin/orders/${online.order.id}/payment/collect`, {}, admin)).body.code, "NOT_COD");
        });

        await check("cancelled and failed payments keep the order retryable", async () => {
            const id = online.order.id;
            const c = await call("POST", `/orders/${id}/payment/outcome`, { outcome: "CANCELLED" }, asha.token);
            assert.equal(c.body.data.paymentStatus, "PENDING");
            assert.equal(c.body.data.canRetryPayment, true);
            pay(online.checkout.razorpayOrderId, "failed");
            const f = await call("POST", `/orders/${id}/payment/outcome`, { outcome: "FAILED", reason: "Bank declined" }, asha.token);
            assert.equal(f.body.data.paymentStatus, "FAILED");
            assert.equal(f.body.data.orderStatus, "PENDING");
            const retry = await call("POST", `/orders/${id}/payment/retry`, {}, asha.token);
            assert.equal(retry.status, 200, JSON.stringify(retry.body));
            assert.equal(retry.body.data.checkout.razorpayOrderId, online.checkout.razorpayOrderId);
            assert.equal(retry.body.data.order.paymentStatus, "PENDING");
        });

        await check("invalid signature and mismatched amount are rejected", async () => {
            const id = online.order.id;
            const bad = pay(online.checkout.razorpayOrderId, "captured", 100);
            assert.equal((await call("POST", `/orders/${id}/payment/verify`, { ...callback(bad), razorpay_signature: "0".repeat(64) }, asha.token)).body.code, "INVALID_SIGNATURE");
            assert.equal((await call("POST", `/orders/${id}/payment/verify`, callback(bad), asha.token)).body.code, "PAYMENT_MISMATCH");
            gateway.payments.delete(bad.id);
        });

        await check("verified payment confirms the order once", async () => {
            const before = await stockOf(dal);
            const p = pay(online.checkout.razorpayOrderId, "authorized");
            const id = online.order.id;
            const [a, b] = await Promise.all([
                call("POST", `/orders/${id}/payment/verify`, callback(p), asha.token),
                webhook("payment.captured", p),
            ]);
            assert.equal(a.status, 200, JSON.stringify(a.body));
            assert.equal(b.status, 200, JSON.stringify(b.body));
            assert.equal(a.body.data.paymentStatus, "PAID");
            assert.equal(a.body.data.orderStatus, "CONFIRMED");
            assert.equal(await stockOf(dal), before);
            assert.equal((await CustomerCart.findOne({ customer: asha.id }).lean()).items.length, 0);
            const stored = await Order.findById(id).lean();
            assert.equal(stored.timeline.filter((t) => t.status === "CONFIRMED").length, 1);
        });

        await check("webhooks verify signatures and ignore duplicates", async () => {
            await fillCart(ravi, [[dal, 1]]);
            const r = (await checkout(ravi, "RAZORPAY")).body.data;
            const p = pay(r.checkout.razorpayOrderId);
            assert.equal((await webhook("payment.captured", p, "evt_bad", "wrong")).status, 400);
            assert.equal((await webhook("payment.captured", p, "evt_1")).status, 200);
            const dup = await webhook("payment.captured", p, "evt_1");
            assert.equal(dup.body.message, "Event already processed");
            const status = (await call("GET", `/orders/${r.order.id}/payment-status`, undefined, ravi.token)).body.data;
            assert.equal(status.paymentStatus, "PAID");
            assert.equal(status.orderStatus, "CONFIRMED");
        });

        await check("delayed webhook is reconciled from the gateway", async () => {
            await fillCart(ravi, [[dal, 1]]);
            const r = (await checkout(ravi, "RAZORPAY")).body.data;
            const p = pay(r.checkout.razorpayOrderId);
            const status = (await call("GET", `/orders/${r.order.id}/payment-status`, undefined, ravi.token)).body.data;
            assert.equal(status.paymentStatus, "PAID");
            assert.equal((await webhook("payment.captured", p)).status, 200);
            const stored = await Order.findById(r.order.id).lean();
            assert.equal(stored.timeline.filter((t) => t.status === "PAID").length, 1);
        });

        await check("expired reservations release stock and late payments are refunded", async () => {
            await fillCart(ravi, [[dal, 1]]);
            const before = await stockOf(dal);
            const r = (await checkout(ravi, "RAZORPAY")).body.data;
            await Order.updateOne({ _id: r.order.id }, { reservationExpiresAt: new Date(Date.now() - 1000) });
            await orders.runMaintenance();
            await orders.runMaintenance();
            assert.equal((await Order.findById(r.order.id)).orderStatus, "CANCELLED");
            assert.equal(await stockOf(dal), before);
            assert.equal((await call("POST", `/orders/${r.order.id}/payment/retry`, {}, ravi.token)).status, 409);
            const p = pay(r.checkout.razorpayOrderId);
            assert.equal((await webhook("payment.captured", p)).status, 200);
            const late = await Order.findById(r.order.id).lean();
            assert.equal(late.orderStatus, "CANCELLED");
            assert.equal(late.paymentStatus, "REFUNDED");
            assert.equal(await stockOf(dal), before);
        });

        await check("a new checkout replaces an abandoned online order", async () => {
            await fillCart(ravi, [[dal, 1]]);
            const before = await stockOf(dal);
            const first = (await checkout(ravi, "RAZORPAY")).body.data;
            const second = (await checkout(ravi, "COD")).body.data;
            assert.equal((await Order.findById(first.order.id)).orderStatus, "CANCELLED");
            assert.equal(second.order.orderStatus, "CONFIRMED");
            assert.equal(await stockOf(dal), before - 1);
        });

        await check("cancelling a paid online order refunds it", async () => {
            const before = await stockOf(dal);
            const r = await call("POST", `/orders/${online.order.id}/cancel`, { reason: "Test" }, asha.token);
            assert.equal(r.body.data.orderStatus, "CANCELLED");
            assert.equal(r.body.data.paymentStatus, "REFUNDED");
            assert.equal(await stockOf(dal), before + 2);
        });

        await check("admin order listing, filters, pagination and details", async () => {
            const all = await call("GET", "/admin/orders?limit=2&page=1", undefined, admin);
            assert.equal(all.status, 200, JSON.stringify(all.body));
            assert.equal(all.body.data.length, 2);
            assert.ok(all.body.pagination.total > 2);
            assert.ok(all.body.statusCounts.CONFIRMED >= 1);
            const pendingOnly = await call("GET", "/admin/orders?orderStatus=CANCELLED", undefined, admin);
            assert.ok(pendingOnly.body.data.every((o) => o.orderStatus === "CANCELLED"));
            const filtered = await call("GET", "/admin/orders?paymentMethod=RAZORPAY&paymentStatus=PAID", undefined, admin);
            assert.ok(filtered.body.data.length > 0);
            assert.ok(filtered.body.data.every((o) => o.paymentMethod === "RAZORPAY" && o.paymentStatus === "PAID"));
            const found = await call("GET", `/admin/orders?search=${cod.orderNumber}`, undefined, admin);
            assert.equal(found.body.pagination.total, 1);
            const detail = (await call("GET", `/admin/orders/${online.order.id}`, undefined, admin)).body.data;
            assert.equal(detail.payment.razorpayOrderId, online.checkout.razorpayOrderId);
            assert.ok(detail.timeline.length > 0);
            assert.equal(detail.customer.name, "Customer 1");
        });

        await check("admin status transitions and COD collection", async () => {
            await fillCart(asha, [[dal, 1]]);
            const o = (await checkout(asha)).body.data.order;
            const stock = await stockOf(dal);
            assert.equal((await call("POST", `/admin/orders/${o.id}/payment/collect`, {}, admin)).status, 409);
            assert.equal((await call("PATCH", `/admin/orders/${o.id}/status`, { status: "DELIVERED" }, admin)).body.code, "INVALID_TRANSITION");
            for (const status of ["PROCESSING", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED"]) {
                if (status === "DELIVERED") {
                    assert.equal((await call("PATCH", `/admin/orders/${o.id}/status`, { status }, admin)).status, 400);
                    const customerOrder = (await call("GET", `/orders/${o.id}`, undefined, asha.token)).body.data;
                    assert.match(customerOrder.deliveryCode, /^\d{4}$/);
                    const wrongCode = customerOrder.deliveryCode === "0000" ? "0001" : "0000";
                    assert.equal((await call("PATCH", `/admin/orders/${o.id}/status`, { status, deliveryCode: wrongCode }, admin)).body.code, "DELIVERY_CODE_WRONG");
                    const adminOrder = (await call("GET", `/admin/orders/${o.id}`, undefined, admin)).body.data;
                    assert.equal(adminOrder.deliveryCode, undefined);
                    const r = await call("PATCH", `/admin/orders/${o.id}/status`, { status, deliveryCode: customerOrder.deliveryCode }, admin);
                    assert.equal(r.body.data.orderStatus, "DELIVERED");
                    continue;
                }
                const r = await call("PATCH", `/admin/orders/${o.id}/status`, { status }, admin);
                assert.equal(r.body.data.orderStatus, status);
                if (status === "OUT_FOR_DELIVERY") {
                    const customerOrder = (await call("GET", `/orders/${o.id}`, undefined, asha.token)).body.data;
                    assert.match(customerOrder.deliveryCode, /^\d{4}$/);
                    assert.equal(r.body.data.deliveryCode, undefined);
                    const listed = (await call("GET", "/orders/my-orders", undefined, asha.token)).body.data.find((row) => row.id === o.id);
                    assert.equal(listed.deliveryCode, customerOrder.deliveryCode);
                    const adminListed = (await call("GET", "/admin/orders?search=" + o.orderNumber, undefined, admin)).body.data[0];
                    assert.equal(adminListed.deliveryCode, undefined);
                }
                if (status === "PACKED") assert.equal((await call("POST", `/orders/${o.id}/cancel`, {}, asha.token)).status, 409);
            }
            const paid = await call("POST", `/admin/orders/${o.id}/payment/collect`, {}, admin);
            assert.equal(paid.body.data.paymentStatus, "PAID");
            assert.equal(paid.body.data.orderStatus, "DELIVERED");
            assert.equal((await call("POST", `/admin/orders/${o.id}/payment/collect`, {}, admin)).status, 409);
            assert.equal(await stockOf(dal), stock);
        });

        await check("admin order routes enforce authorization", async () => {
            assert.equal((await call("GET", "/admin/orders")).status, 401);
            assert.equal((await call("GET", "/admin/orders", undefined, asha.token)).status, 403);
            assert.equal((await call("GET", "/admin/orders", undefined, staff)).status, 200);
            assert.equal((await call("PATCH", `/admin/orders/${cod.id}/status`, { status: "PROCESSING" }, staff)).status, 403);
            assert.equal((await call("POST", `/admin/orders/${cod.id}/payment/collect`, {}, staff)).status, 403);
            assert.equal((await call("GET", "/orders/my-orders", undefined, admin)).status, 403);
        });

        await check("admin customer list shows registered customers", async () => {
            const list = await call("GET", "/admin/customers?limit=2", undefined, admin);
            assert.equal(list.status, 200, JSON.stringify(list.body));
            assert.equal(list.body.data.length, 2);
            assert.equal(list.body.pagination.total, await Customer.countDocuments());
            assert.ok(!JSON.stringify(list.body).includes("passwordHash"));
            const found = await call("GET", "/admin/customers?search=c1@example.com", undefined, admin);
            assert.equal(found.body.pagination.total, 1);
            assert.equal(found.body.data[0].totalOrders, 1);
            const detail = await call("GET", `/admin/customers/${asha.id}`, undefined, admin);
            assert.equal(detail.body.data.addresses.length, 1);
            assert.ok(detail.body.data.recentOrders.length > 0);
            assert.equal((await call("GET", "/admin/customers", undefined, staff)).status, 403);
            assert.equal((await call("GET", "/admin/customers", undefined, asha.token)).status, 403);
        });

        await check("website checkout is recorded and filterable by source", async () => {
            const buyer = await makeCustomer();
            const webOnly = await product("Web Only", { visibility: { app: false, website: true } });
            await fillCart(buyer, [[webOnly, 1]]);
            const body = { addressId: buyer.addressId, paymentMethod: "COD", idempotencyKey: "web-key-0001" };
            assert.equal((await call("POST", "/orders/checkout/preview", { addressId: buyer.addressId }, buyer.token)).status, 409);
            assert.equal((await call("POST", "/orders/checkout/preview?platform=website", { addressId: buyer.addressId }, buyer.token)).status, 200);
            const placed = await call("POST", "/orders/checkout?platform=website", body, buyer.token);
            assert.equal(placed.status, 201, JSON.stringify(placed.body));
            const web = (await call("GET", "/admin/orders?platform=website", undefined, admin)).body.data;
            assert.deepEqual(web.map((o) => [o.id, o.placedFrom]), [[placed.body.data.order.id, "website"]]);
            const fromApp = (await call("GET", "/admin/orders?platform=app&limit=100", undefined, admin)).body;
            assert.equal(fromApp.pagination.total, (await Order.countDocuments()) - 1);
            const detail = (await call("GET", `/admin/orders/${web[0].id}`, undefined, admin)).body.data;
            assert.equal(detail.placedFrom, "website");
        });

        console.log(`\n${passed} order checks passed`);
    } finally {
        server.close();
        if (mongoose.connection.name === TEST_DB) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
};

run().then(
    () => process.exit(0),
    (error) => {
        console.error(error);
        process.exit(1);
    }
);
