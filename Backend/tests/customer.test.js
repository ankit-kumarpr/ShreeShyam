// Runs the customer API against a throwaway database on the configured cluster.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const TEST_DB = `sst_customer_test_${Date.now()}`;
const url = new URL(process.env.MONGOURL);
url.pathname = `/${TEST_DB}`;
process.env.MONGOURL = url.toString();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../app");
const Customer = require("../models/Customer");
const CustomerCart = require("../models/CustomerCart");
const CustomerWishlist = require("../models/CustomerWishlist");
const Category = require("../models/Category");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");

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

const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
};

const PW = "Grocery123";

const createCustomer = async (n) => {
    const email = `user${n}@example.com`;
    const reg = await call("POST", "/customers/register", { name: `User ${n}`, phone: `98765000${String(n).padStart(2, "0")}`, email });
    assert.equal(reg.status, 201);
    const set = await call("POST", "/customers/set-password", { setupToken: reg.body.data.setupToken, password: PW, confirmPassword: PW });
    assert.equal(set.status, 200);
    const login = await call("POST", "/customers/login", { email, password: PW });
    assert.equal(login.status, 200);
    return { email, ...login.body.data };
};

const run = async () => {
    await mongoose.connection.asPromise();
    assert.equal(mongoose.connection.name, TEST_DB);
    await Promise.all([Customer.init(), CustomerCart.init(), CustomerWishlist.init()]);
    const server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api/v1`;

    try {
        let setupToken;
        await check("register validates input", async () => {
            assert.equal((await call("POST", "/customers/register", { name: "Asha", phone: "9876543210", email: "bad" })).status, 400);
            assert.equal((await call("POST", "/customers/register", { phone: "9876543210", email: "a@example.com" })).status, 400);
            assert.equal((await call("POST", "/customers/register", { name: "Asha", phone: "12345", email: "a@example.com" })).status, 400);
        });

        await check("register creates pending customer with SSTUSE0001", async () => {
            const r = await call("POST", "/customers/register", { name: "Asha Verma", phone: "+91 98765 43210", email: "  Asha@Example.COM " });
            assert.equal(r.status, 201);
            assert.equal(r.body.data.customer.customerId, "SSTUSE0001");
            assert.equal(r.body.data.customer.email, "asha@example.com");
            assert.equal(r.body.data.customer.phone, "9876543210");
            assert.equal(r.body.data.customer.accountStatus, "PENDING");
            setupToken = r.body.data.setupToken;
        });

        await check("pending customer cannot log in", async () => {
            assert.equal((await call("POST", "/customers/login", { email: "asha@example.com", password: PW })).status, 401);
        });

        await check("set password validation and success", async () => {
            assert.equal((await call("POST", "/customers/set-password", { setupToken, password: "short1", confirmPassword: "short1" })).status, 400);
            assert.equal((await call("POST", "/customers/set-password", { setupToken, password: "onlyletters", confirmPassword: "onlyletters" })).status, 400);
            assert.equal((await call("POST", "/customers/set-password", { setupToken, password: PW, confirmPassword: "Other1234" })).status, 400);
            const r = await call("POST", "/customers/set-password", { setupToken, password: PW, confirmPassword: PW });
            assert.equal(r.status, 200);
            assert.equal(r.body.data.customer.accountStatus, "ACTIVE");
            assert.ok(!JSON.stringify(r.body).includes("passwordHash"));
            const stored = await Customer.findOne({ email: "asha@example.com" }).select("+passwordHash");
            assert.notEqual(stored.passwordHash, PW);
            assert.match(stored.passwordHash, /^\$2[aby]\$/);
            const again = await call("POST", "/customers/set-password", { setupToken, password: "Other1234", confirmPassword: "Other1234" });
            assert.equal(again.status, 400);
        });

        await check("duplicate email and phone are rejected", async () => {
            const e = await call("POST", "/customers/register", { name: "Other", phone: "9876543211", email: "ASHA@example.com" });
            assert.equal(e.status, 409);
            assert.equal(e.body.code, "EMAIL_EXISTS");
            const p = await call("POST", "/customers/register", { name: "Other", phone: "9876543210", email: "other@example.com" });
            assert.equal(p.status, 409);
            assert.equal(p.body.code, "PHONE_EXISTS");
            const same = await call("POST", "/customers/register", { name: "Asha", phone: "9876543210", email: "asha@example.com" });
            assert.equal(same.status, 409);
        });

        await check("concurrent registrations get unique sequential IDs", async () => {
            const results = await Promise.all(
                Array.from({ length: 8 }, (_, i) =>
                    call("POST", "/customers/register", { name: `C ${i}`, phone: `90000000${10 + i}`, email: `c${i}@example.com` })
                )
            );
            const ids = results.map((r) => r.body.data.customer.customerId).sort();
            assert.deepEqual(ids, Array.from({ length: 8 }, (_, i) => `SSTUSE${String(i + 2).padStart(4, "0")}`));
            await Customer.deleteOne({ customerId: "SSTUSE0009" });
            const next = await call("POST", "/customers/register", { name: "Next", phone: "9000000099", email: "next@example.com", platform: "website" });
            assert.equal(next.body.data.customer.customerId, "SSTUSE0010");
        });

        let asha;
        await check("login, refresh and token checks", async () => {
            const wrong = await call("POST", "/customers/login", { email: "asha@example.com", password: "Wrong1234" });
            const missing = await call("POST", "/customers/login", { email: "nobody@example.com", password: "Wrong1234" });
            assert.equal(wrong.status, 401);
            assert.equal(wrong.body.message, missing.body.message);

            const ok = await call("POST", "/customers/login", { email: "ASHA@example.com", password: PW });
            assert.equal(ok.status, 200);
            asha = ok.body.data;
            assert.equal((await call("GET", "/customers/me", undefined, asha.accessToken)).body.data.customerId, "SSTUSE0001");
            assert.equal((await call("GET", "/customers/me", undefined, "garbage")).status, 401);
            const expired = jwt.sign({ id: asha.customer.id, role: "CUSTOMER" }, process.env.JWT_ACCESS_SECRET, { expiresIn: -10 });
            assert.equal((await call("GET", "/customers/me", undefined, expired)).body.code, "TOKEN_EXPIRED");

            const refreshed = await call("POST", "/customers/refresh-token", { refreshToken: asha.refreshToken });
            assert.equal(refreshed.status, 200);
            assert.equal((await call("POST", "/customers/refresh-token", { refreshToken: asha.refreshToken })).status, 401);
            asha = refreshed.body.data;

            const profile = await call("PATCH", "/customers/me", { name: "Asha V" }, asha.accessToken);
            assert.equal(profile.body.data.name, "Asha V");
            assert.equal(profile.body.data.avatar, null);
            const missingPhoto = await call("POST", "/customers/me/avatar", {}, asha.accessToken);
            assert.equal(missingPhoto.status, 400);
        });

        await check("inactive account is blocked", async () => {
            const other = await createCustomer(1);
            await Customer.updateOne({ email: other.email }, { accountStatus: "INACTIVE" });
            assert.equal((await call("POST", "/customers/login", { email: other.email, password: PW })).status, 403);
            assert.equal((await call("GET", "/customers/me", undefined, other.accessToken)).status, 403);
        });

        await check("customer token cannot reach admin routes", async () => {
            for (const route of ["/products", "/categories", "/banners", "/coupons", "/auth/me"]) {
                assert.equal((await call("GET", route, undefined, asha.accessToken)).status, 403, route);
            }
            const adminLike = jwt.sign({ id: asha.customer.id, role: "ADMIN" }, process.env.JWT_ACCESS_SECRET, { expiresIn: 60 });
            assert.equal((await call("GET", "/customers/cart", undefined, adminLike)).status, 403);
        });

        const category = await Category.create({ name: "Test", slug: "test" });
        const make = async (name, status = "ACTIVE") =>
            Product.create({ name, slug: name.toLowerCase(), category: category._id, status, productType: "VARIABLE" });
        let sku = 0;
        const variant = (product, qty, extra = {}) =>
            ProductVariant.create({ product: product._id, name: `${qty} G`, quantity: qty, unit: "G", sku: `T${++sku}`, mrp: 100, sellingPrice: 80, stock: 20, maxOrderQty: 10, ...extra });

        const milk = await make("Milk");
        const milk500 = await variant(milk, 500);
        const milk1k = await variant(milk, 1000);
        const bread = await make("Bread");
        const breadV = await variant(bread, 400, { stock: 3 });
        const eggs = await make("Eggs");
        const eggsV = await variant(eggs, 6);
        const off = await make("Off", "INACTIVE");
        const offV = await variant(off, 1);
        const id = (d) => String(d._id);
        const t = asha.accessToken;

        await check("cart add, update, remove and validation", async () => {
            const add = await call("POST", "/customers/cart/items", { productId: id(milk), variantId: id(milk500), quantity: 1, price: 1 }, t);
            assert.equal(add.status, 201);
            assert.equal(add.body.data.items[0].price, 80);
            assert.equal(add.body.data.totals.subtotal, 80);
            assert.equal((await call("POST", "/customers/cart/items", { productId: id(milk), variantId: id(breadV) }, t)).status, 404);
            assert.equal((await call("POST", "/customers/cart/items", { productId: id(off), variantId: id(offV) }, t)).status, 409);
            assert.equal((await call("POST", "/customers/cart/items", { productId: id(bread), variantId: id(breadV), quantity: 4 }, t)).status, 409);
            await Product.updateOne({ _id: milk._id }, { gstPercent: 5 });
            const taxed = (await call("GET", "/customers/cart", undefined, t)).body.data;
            assert.equal(taxed.items[0].gstPercent, 5);
            assert.equal(taxed.totals.tax, 4);
            assert.equal(taxed.totals.deliveryCharge, 0);
            assert.equal(taxed.totals.grandTotal, 84);
            const itemId = add.body.data.items[0].itemId;
            assert.equal((await call("PATCH", `/customers/cart/items/${itemId}`, { quantity: 11 }, t)).status, 409);
            assert.equal((await call("PATCH", `/customers/cart/items/${itemId}`, { quantity: 0 }, t)).status, 400);
            assert.equal((await call("PATCH", `/customers/cart/items/${itemId}`, { quantity: 2 }, t)).body.data.items[0].quantity, 2);
            await call("PATCH", `/customers/cart/items/${itemId}`, { quantity: 1 }, t);
            await call("POST", "/customers/cart/items", { productId: id(eggs), variantId: id(eggsV) }, t);
        });

        await check("cart merge combines, separates and reports issues", async () => {
            const payload = {
                mergeId: "merge-test-0001",
                items: [
                    { productId: id(milk), variantId: id(milk500), quantity: 2 },
                    { productId: id(milk), variantId: id(milk1k), quantity: 1 },
                    { productId: id(bread), variantId: id(breadV), quantity: 5 },
                    { productId: id(off), variantId: id(offV), quantity: 1 },
                    { productId: id(milk), variantId: id(eggsV), quantity: 1 },
                    { productId: "nope", variantId: "x", quantity: 1 },
                    { productId: String(new mongoose.Types.ObjectId()), variantId: id(eggsV), quantity: 1 },
                ],
            };
            const r = await call("POST", "/customers/cart/merge", payload, t);
            assert.equal(r.status, 200);
            const qty = Object.fromEntries(r.body.data.items.map((i) => [i.variantId, i.quantity]));
            assert.deepEqual(qty, { [id(milk500)]: 3, [id(eggsV)]: 1, [id(milk1k)]: 1, [id(breadV)]: 3 });
            const s = r.body.data.summary;
            assert.equal(s.combined, 1);
            assert.equal(s.added, 2);
            assert.equal(s.adjusted[0].code, "INSUFFICIENT_STOCK");
            assert.deepEqual(s.skipped.map((x) => x.code).sort(), ["INVALID_ITEM", "PRODUCT_INACTIVE", "PRODUCT_NOT_FOUND", "VARIANT_NOT_FOUND"]);

            const retry = await call("POST", "/customers/cart/merge", payload, t);
            assert.equal(retry.body.data.summary.alreadyApplied, true);
            assert.equal(retry.body.data.items.find((i) => i.variantId === id(milk500)).quantity, 3);
        });

        await check("concurrent cart writes are not lost", async () => {
            await Promise.all([1, 2, 3].map(() => call("POST", "/customers/cart/items", { productId: id(eggs), variantId: id(eggsV) }, t)));
            const r = await call("GET", "/customers/cart", undefined, t);
            assert.equal(r.body.data.items.find((i) => i.variantId === id(eggsV)).quantity, 4);
        });

        await check("wishlist add, merge, remove", async () => {
            await call("POST", "/customers/wishlist/items", { productId: id(milk) }, t);
            const m = await call("POST", "/customers/wishlist/merge", { productIds: [id(milk), id(bread), id(off), "bad"] }, t);
            assert.deepEqual(m.body.data.productIds.sort(), [id(milk), id(bread)].sort());
            assert.equal(m.body.data.summary.added, 1);
            assert.equal(m.body.data.summary.skipped.length, 2);
            const d = await call("DELETE", `/customers/wishlist/items/${id(bread)}`, undefined, t);
            assert.deepEqual(d.body.data.productIds, [id(milk)]);
        });

        await check("customers cannot touch each other's cart or wishlist", async () => {
            const other = await createCustomer(2);
            const mine = (await call("GET", "/customers/cart", undefined, t)).body.data.items[0].itemId;
            assert.equal((await call("GET", "/customers/cart", undefined, other.accessToken)).body.data.items.length, 0);
            assert.equal((await call("PATCH", `/customers/cart/items/${mine}`, { quantity: 1 }, other.accessToken)).status, 404);
            assert.equal((await call("DELETE", `/customers/cart/items/${mine}`, undefined, other.accessToken)).status, 404);
            assert.equal((await call("GET", "/customers/wishlist", undefined, other.accessToken)).body.data.productIds.length, 0);
            await call("DELETE", `/customers/wishlist/items/${id(milk)}`, undefined, other.accessToken);
            await call("DELETE", "/customers/cart", undefined, other.accessToken);
            assert.equal((await call("GET", "/customers/wishlist", undefined, t)).body.data.productIds.length, 1);
            assert.equal((await call("GET", "/customers/cart", undefined, t)).body.data.items.length, 4);
        });

        await check("clear and logout", async () => {
            assert.equal((await call("DELETE", "/customers/cart", undefined, t)).body.data.items.length, 0);
            assert.equal((await call("DELETE", "/customers/wishlist", undefined, t)).body.data.productIds.length, 0);
            assert.equal((await call("POST", "/customers/logout", {}, t)).status, 200);
            assert.equal((await call("POST", "/customers/refresh-token", { refreshToken: asha.refreshToken })).status, 401);
        });

        await check("registration and login platform are recorded", async () => {
            const User = require("../models/User");
            const { generateAccessToken } = require("../utils/tokenUtils");
            const adminUser = await User.create({ name: "Admin", email: "admin@example.com", phone: "9000000001", password: "Admin@123", userType: "ADMIN", isSuperAdmin: true, address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" } });
            const admin = generateAccessToken(adminUser._id, "ADMIN");
            await Customer.collection.updateOne({ email: "c0@example.com" }, { $unset: { registeredFrom: "" } });
            await call("POST", "/customers/login", { email: "asha@example.com", password: PW, platform: "website" });

            const web = (await call("GET", "/admin/customers?platform=website", undefined, admin)).body.data;
            assert.deepEqual(web.map((c) => [c.email, c.registeredFrom]), [["next@example.com", "website"]]);
            const fromApp = (await call("GET", "/admin/customers?platform=app&limit=50", undefined, admin)).body.data;
            assert.equal(fromApp.length, (await Customer.countDocuments()) - 1);
            assert.equal(fromApp.find((c) => c.email === "c0@example.com").registeredFrom, "app");
            const detail = (await call("GET", `/admin/customers/${asha.customer.id}`, undefined, admin)).body.data;
            assert.equal(detail.registeredFrom, "app");
            assert.equal(detail.lastLoginFrom, "website");
            assert.equal((await call("GET", "/admin/customers?platform=tv", undefined, admin)).status, 400);
        });

        await check("website cart and wishlist use website visibility", async () => {
            await Product.updateOne({ _id: eggs._id }, { "visibility.app": false });
            const line = { productId: id(eggs), variantId: id(eggsV) };
            assert.equal((await call("POST", "/customers/cart/items", line, t)).status, 409);
            const added = await call("POST", "/customers/cart/items?platform=website", line, t);
            assert.equal(added.status, 201);
            assert.equal(added.body.data.items[0].available, true);
            const wished = await call("POST", "/customers/wishlist/items?platform=website", { productId: id(eggs) }, t);
            assert.deepEqual(wished.body.data.productIds, [id(eggs)]);
        });

        console.log(`\n${passed} checks passed`);
    } finally {
        server.close();
    }
};

run()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (mongoose.connection.name === TEST_DB) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
        process.exit();
    });
