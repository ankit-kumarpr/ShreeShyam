const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const TEST_DB = `sst_catalog_test_${Date.now()}`;
const url = new URL(process.env.MONGOURL);
url.pathname = `/${TEST_DB}`;
process.env.MONGOURL = url.toString();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const app = require("../app");
const Category = require("../models/Category");
const Brand = require("../models/Brand");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");

let base;
let passed = 0;

const call = async (route) => {
    const res = await fetch(`${base}${route}`);
    return { status: res.status, body: await res.json() };
};

const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
};

const run = async () => {
    await mongoose.connection.asPromise();
    assert.equal(mongoose.connection.name, TEST_DB);
    const server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api/v1`;

    try {
        const grocery = await Category.create({ name: "Grocery", slug: "grocery", status: "ACTIVE" });
        const brand = await Brand.create({ name: "Farm Fresh", slug: "farm-fresh", status: "ACTIVE" });
        const rice = await Product.create({
            name: "Basmati Rice",
            slug: "basmati-rice",
            category: grocery._id,
            brand: brand._id,
            status: "ACTIVE",
            productType: "SIMPLE",
            isFeatured: true,
            tags: ["rice"],
        });
        const salt = await Product.create({
            name: "Rock Salt",
            slug: "rock-salt",
            category: grocery._id,
            status: "ACTIVE",
            productType: "SIMPLE",
            tags: ["salt"],
        });
        await ProductVariant.create({
            product: rice._id,
            name: "1 KG",
            quantity: 1,
            unit: "KG",
            sku: "RICE1",
            mrp: 200,
            sellingPrice: 150,
            stock: 8,
        });
        await ProductVariant.create({
            product: salt._id,
            name: "1 KG",
            quantity: 1,
            unit: "KG",
            sku: "SALT1",
            mrp: 40,
            sellingPrice: 40,
            stock: 0,
        });

        await check("public products paginate and search", async () => {
            const all = await call("/products/public?platform=app&limit=1&page=1");
            assert.equal(all.status, 200);
            assert.equal(all.body.data.length, 1);
            assert.equal(all.body.pagination.total, 2);
            const search = await call("/products/public?platform=app&search=basmati");
            assert.equal(search.body.data.length, 1);
            assert.equal(search.body.data[0].name, "Basmati Rice");
        });

        await check("public products sort and filter on the server", async () => {
            const cheap = await call("/products/public?platform=app&sort=priceLow");
            assert.equal(cheap.body.data[0].name, "Rock Salt");
            const deals = await call("/products/public?platform=app&tag=deal");
            assert.equal(deals.body.data.length, 1);
            assert.equal(deals.body.data[0].name, "Basmati Rice");
            const featured = await call("/products/public?platform=app&featured=true");
            assert.equal(featured.body.data.length, 1);
            const branded = await call("/products/public?platform=app&brands=Farm%20Fresh");
            assert.equal(branded.body.data.length, 1);
            const ids = await call(`/products/public?platform=app&ids=${rice._id}`);
            assert.equal(ids.body.data.length, 1);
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
