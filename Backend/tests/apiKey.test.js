const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const TEST_DB = `sst_apikey_test_${Date.now()}`;
const url = new URL(process.env.MONGOURL);
url.pathname = `/${TEST_DB}`;
process.env.MONGOURL = url.toString();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const app = require("../app");
const User = require("../models/User");
const AppSetting = require("../models/AppSetting");
const { generateAccessToken } = require("../utils/tokenUtils");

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
            email: "admin-apikey@example.com",
            phone: "9000000021",
            password: "Admin@123",
            userType: "ADMIN",
            isSuperAdmin: true,
            address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" },
        });
        const staffUser = await User.create({
            name: "Staff",
            email: "staff-apikey@example.com",
            phone: "9000000022",
            password: "Staff@123",
            userType: "EMPLOYEE",
            isSuperAdmin: false,
            address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" },
        });
        const admin = generateAccessToken(adminUser._id);
        const staff = generateAccessToken(staffUser._id);

        await check("admin can see that no maps key is saved", async () => {
            const res = await call("GET", "/admin/api-keys", undefined, admin);
            assert.equal(res.status, 200);
            assert.equal(res.body.data.googleMapsConfigured, false);
            assert.equal(res.body.data.googleMapsKeyMasked, "");
            assert.equal(JSON.stringify(res.body).includes("AIza"), false);
        });

        await check("staff cannot read or save the maps key", async () => {
            assert.equal((await call("GET", "/admin/api-keys", undefined, staff)).status, 403);
            assert.equal((await call("PUT", "/admin/api-keys", { googleMapsApiKey: "AIzaSyDummyKeyValue1234567890" }, staff)).status, 403);
        });

        await check("invalid maps key is rejected before it is stored", async () => {
            const res = await call("PUT", "/admin/api-keys", { googleMapsApiKey: "not-a-key" }, admin);
            assert.equal(res.status, 400);
            assert.equal(await AppSetting.countDocuments(), 0);
        });

        await check("location search asks for the admin key and never returns a key", async () => {
            const res = await call("GET", "/location/search?q=jaipur");
            assert.equal(res.status, 503);
            assert.equal(res.body.code, "MAPS_KEY_MISSING");
            assert.equal(JSON.stringify(res.body).includes("AIza"), false);
        });

        console.log(`\n${passed} api key checks passed`);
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
