const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const TEST_DB = `sst_warehouse_test_${Date.now()}`;
const url = new URL(process.env.MONGOURL);
url.pathname = `/${TEST_DB}`;
process.env.MONGOURL = url.toString();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const app = require("../app");
const User = require("../models/User");
const Category = require("../models/Category");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const StockBalance = require("../models/StockBalance");
const { generateAccessToken } = require("../utils/tokenUtils");
const { pointInPolygon } = require("../services/fulfillment.service");
const stock = require("../services/stock.service");
const StockMovement = require("../models/StockMovement");

let passed = 0;
const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
};

const run = async () => {
    await mongoose.connect(process.env.MONGOURL);
    const server = app.listen(0);
    const base = `http://127.0.0.1:${server.address().port}/api/v1`;
    const call = async (method, route, body, token) => {
        const res = await fetch(`${base}${route}`, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
        });
        return { status: res.status, body: await res.json() };
    };

    try {
        const adminUser = await User.create({
            name: "Admin",
            email: "admin-warehouse@example.com",
            phone: "9000000031",
            password: "Admin@123",
            userType: "ADMIN",
            isSuperAdmin: true,
            address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" },
        });
        const admin = generateAccessToken(adminUser._id);
        const category = await Category.create({ name: "Atta", slug: "atta-wh", status: "ACTIVE" });
        const product = await Product.create({
            name: "Warehouse Atta",
            slug: "warehouse-atta",
            category: category._id,
            productType: "SIMPLE",
            status: "ACTIVE",
            images: [{ url: "https://example.com/atta.jpg", isPrimary: true }],
        });
        const variant = await ProductVariant.create({
            product: product._id,
            name: "1 KG",
            quantity: 1,
            unit: "KG",
            sku: "WH-ATTA-1",
            mrp: 100,
            sellingPrice: 90,
            stock: 0,
        });

        const square = [
            { lat: 26.90, lng: 75.78 },
            { lat: 26.90, lng: 75.80 },
            { lat: 26.92, lng: 75.80 },
            { lat: 26.92, lng: 75.78 },
        ];

        await check("point in polygon accepts inside and rejects outside", async () => {
            assert.equal(pointInPolygon(26.91, 75.79, square), true);
            assert.equal(pointInPolygon(26.95, 75.79, square), false);
        });

        let warehouseId;
        await check("admin can create warehouse and polygon zone with pagination", async () => {
            const created = await call("POST", "/admin/warehouses", {
                name: "Chomu Warehouse",
                code: "CHOMU",
                latitude: 26.91,
                longitude: 75.79,
                address: "Chomu",
            }, admin);
            assert.equal(created.status, 201);
            warehouseId = created.body.data.id;
            const zone = await call("POST", "/admin/warehouses/zones", {
                warehouse: warehouseId,
                name: "Kalwar",
                polygon: square,
            }, admin);
            assert.equal(zone.status, 201);
            const list = await call("GET", "/admin/warehouses?page=1&limit=10&search=Chomu&status=ACTIVE", undefined, admin);
            assert.equal(list.status, 200);
            assert.equal(list.body.data.length, 1);
            assert.equal(list.body.pagination.total, 1);
            assert.equal(list.body.data[0].zoneCount, 1);
        });

        await check("production 500 transferred 200 keeps total 500", async () => {
            const added = await call("POST", "/admin/warehouses/stock/production", { variantId: variant._id, quantity: 500 }, admin);
            assert.equal(added.status, 200);
            const moved = await call("POST", "/admin/warehouses/stock/transfer", {
                variantId: variant._id,
                fromWarehouse: null,
                toWarehouse: warehouseId,
                quantity: 200,
            }, admin);
            assert.equal(moved.status, 200);
            const rows = await StockBalance.find({ variant: variant._id }).lean();
            const total = rows.reduce((sum, row) => sum + row.stock, 0);
            const production = rows.find((row) => !row.warehouse);
            const warehouse = rows.find((row) => String(row.warehouse) === String(warehouseId));
            assert.equal(total, 500);
            assert.equal(production.stock, 300);
            assert.equal(warehouse.stock, 200);
            const fresh = await ProductVariant.findById(variant._id).lean();
            assert.equal(fresh.stock, 500);
        });

        await check("catalog shows warehouse stock inside zone and hides it outside", async () => {
            const inside = await call("GET", "/products/public?lat=26.91&lng=75.79");
            assert.equal(inside.status, 200);
            assert.equal(inside.body.fulfillment.deliverable, true);
            const item = inside.body.data.find((row) => row.name === "Warehouse Atta");
            assert.equal(item.variants[0].stock, 200);

            const outside = await call("GET", "/products/public?lat=27.2&lng=76.2");
            assert.equal(outside.body.fulfillment.deliverable, false);
            const hidden = outside.body.data.find((row) => row.name === "Warehouse Atta");
            assert.equal(hidden.variants[0].stock, 0);
        });

        await check("stock list filters production and paginates", async () => {
            const list = await call("GET", "/admin/warehouses/stock?location=production&search=WH-ATTA&page=1&limit=10", undefined, admin);
            assert.equal(list.status, 200);
            assert.equal(list.body.data.length, 1);
            assert.equal(list.body.data[0].stock, 300);
            assert.equal(list.body.pagination.total, 1);
        });

        await check("assigned warehouse stock can move back without adding new stock", async () => {
            const moved = await call("POST", "/admin/warehouses/stock/transfer", {
                variantId: variant._id,
                fromWarehouse: warehouseId,
                toWarehouse: null,
                quantity: 50,
            }, admin);
            assert.equal(moved.status, 200);
            const rows = await StockBalance.find({ variant: variant._id }).lean();
            const total = rows.reduce((sum, row) => sum + row.stock, 0);
            const production = rows.find((row) => !row.warehouse);
            const warehouse = rows.find((row) => String(row.warehouse) === String(warehouseId));
            assert.equal(total, 500);
            assert.equal(production.stock, 350);
            assert.equal(warehouse.stock, 150);
        });

        await check("stock entry and assigned stock can be edited and deleted", async () => {
            const entries = await call("GET", "/admin/warehouses/stock/movements?type=PRODUCTION_IN&search=WH-ATTA&page=1&limit=10", undefined, admin);
            assert.equal(entries.status, 200);
            assert.equal(entries.body.data.length, 1);
            const entryId = entries.body.data[0].id;
            const editedEntry = await call("PATCH", `/admin/warehouses/stock/movements/${entryId}`, { quantity: 520, note: "qty fix" }, admin);
            assert.equal(editedEntry.status, 200);
            let rows = await StockBalance.find({ variant: variant._id }).lean();
            let production = rows.find((row) => !row.warehouse);
            let warehouse = rows.find((row) => String(row.warehouse) === String(warehouseId));
            assert.equal(production.stock, 370);
            assert.equal(warehouse.stock, 150);
            const restoredEntry = await call("PATCH", `/admin/warehouses/stock/movements/${entryId}`, { quantity: 500 }, admin);
            assert.equal(restoredEntry.status, 200);

            const transfers = await call("GET", "/admin/warehouses/stock/movements?type=TRANSFER&search=WH-ATTA&page=1&limit=10", undefined, admin);
            assert.equal(transfers.status, 200);
            assert.equal(transfers.body.data.length, 2);
            const latest = transfers.body.data[0];
            assert.equal(latest.quantity, 50);
            assert.equal(latest.fromWarehouseId, warehouseId);
            assert.equal(latest.toProduction, true);
            const editedMove = await call("PATCH", `/admin/warehouses/stock/movements/${latest.id}`, {
                quantity: 40,
                fromWarehouse: warehouseId,
                toWarehouse: null,
            }, admin);
            assert.equal(editedMove.status, 200);
            rows = await StockBalance.find({ variant: variant._id }).lean();
            production = rows.find((row) => !row.warehouse);
            warehouse = rows.find((row) => String(row.warehouse) === String(warehouseId));
            assert.equal(production.stock, 340);
            assert.equal(warehouse.stock, 160);
            const restoredMove = await call("PATCH", `/admin/warehouses/stock/movements/${latest.id}`, {
                quantity: 50,
                fromWarehouse: warehouseId,
                toWarehouse: null,
            }, admin);
            assert.equal(restoredMove.status, 200);

            const extra = await call("POST", "/admin/warehouses/stock/transfer", {
                variantId: variant._id,
                fromWarehouse: null,
                toWarehouse: warehouseId,
                quantity: 10,
            }, admin);
            assert.equal(extra.status, 200);
            const extraList = await call("GET", "/admin/warehouses/stock/movements?type=TRANSFER&search=WH-ATTA&page=1&limit=1", undefined, admin);
            const extraId = extraList.body.data[0].id;
            const deleted = await call("DELETE", `/admin/warehouses/stock/movements/${extraId}`, undefined, admin);
            assert.equal(deleted.status, 200);
            rows = await StockBalance.find({ variant: variant._id }).lean();
            production = rows.find((row) => !row.warehouse);
            warehouse = rows.find((row) => String(row.warehouse) === String(warehouseId));
            const total = rows.reduce((sum, row) => sum + row.stock, 0);
            assert.equal(total, 500);
            assert.equal(production.stock, 350);
            assert.equal(warehouse.stock, 150);
        });

        await check("stock report shows warehouse stock and sold products", async () => {
            await stock.deductWarehouseStock(
                [{ productId: product._id, variantId: variant._id, productName: "Warehouse Atta", variantName: "1 KG", quantity: 20 }],
                warehouseId,
                null,
                "Order TEST-1"
            );
            const report = await call("GET", `/admin/warehouses/stock/report?warehouse=${warehouseId}&search=WH-ATTA&page=1&limit=10`, undefined, admin);
            assert.equal(report.status, 200);
            assert.equal(report.body.data.summary.warehouseStock, 130);
            assert.equal(report.body.data.summary.netSold, 20);
            assert.equal(report.body.data.sold.length, 1);
            assert.equal(report.body.data.sold[0].sold, 20);
            assert.equal(report.body.data.sold[0].stockLeft, 130);
            const history = await call("GET", `/admin/warehouses/stock/movements?type=ORDER_DEDUCT&warehouse=${warehouseId}&search=TEST-1&page=1&limit=10`, undefined, admin);
            assert.equal(history.status, 200);
            assert.equal(history.body.data.length, 1);
            assert.equal(history.body.data[0].quantity, 20);
            assert.equal(await StockMovement.countDocuments({ variant: variant._id, type: "ORDER_DEDUCT" }), 1);
            const blocked = await call("DELETE", `/admin/warehouses/stock/movements/${history.body.data[0].id}`, undefined, admin);
            assert.equal(blocked.status, 400);
        });

        console.log(`\n${passed} warehouse checks passed`);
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
