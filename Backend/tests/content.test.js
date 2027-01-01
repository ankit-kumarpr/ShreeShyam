const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const TEST_DB = `sst_content_test_${Date.now()}`;
const url = new URL(process.env.MONGOURL);
url.pathname = `/${TEST_DB}`;
process.env.MONGOURL = url.toString();

const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const app = require("../app");
const User = require("../models/User");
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
            email: "admin-content@example.com",
            phone: "9000000011",
            password: "Admin@123",
            userType: "ADMIN",
            isSuperAdmin: true,
            address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" },
        });
        const staffUser = await User.create({
            name: "Staff",
            email: "staff-content@example.com",
            phone: "9000000012",
            password: "Staff@123",
            userType: "EMPLOYEE",
            isSuperAdmin: false,
            address: { city: "x", state: "x", pincode: "1", locality: "x", street: "x" },
        });
        const admin = generateAccessToken(adminUser._id, "ADMIN");
        const staff = generateAccessToken(staffUser._id, "EMPLOYEE");

        await check("public content seeds company, pages and FAQs", async () => {
            const res = await call("GET", "/content");
            assert.equal(res.status, 200);
            assert.equal(res.body.data.company.companyName, "Shree Shyam Traders");
            assert.equal(res.body.data.faqs.length, 5);
            assert.ok(res.body.data.pages.terms.body.length > 10);
            assert.ok(res.body.data.pages.refund.body.length > 10);
            assert.ok(res.body.data.pages.shipping.body.length > 10);
            assert.equal(res.body.data.company.accountNumber, undefined);
        });

        await check("admin can save company profile and bank details stay private", async () => {
            const saved = await call("PUT", "/admin/content/company", {
                companyName: "Shree Shyam Traders",
                tagline: "Fresh groceries",
                email: "care@shreeshyamtraders.com",
                phone: "9876543210",
                addressLine1: "12 Market Road",
                city: "Jaipur",
                state: "Rajasthan",
                pincode: "302001",
                country: "India",
                gstNumber: "08ABCDE1234F1Z5",
                accountHolderName: "Shree Shyam Traders",
                bankName: "State Bank",
                accountNumber: "12345678901",
                ifsc: "SBIN0001234",
                branch: "MI Road",
                upiId: "shreeshyam@upi",
            }, admin);
            assert.equal(saved.status, 200);
            assert.equal(saved.body.data.accountNumber, "12345678901");

            const pub = await call("GET", "/content");
            assert.equal(pub.body.data.company.gstNumber, "08ABCDE1234F1Z5");
            assert.equal(pub.body.data.company.city, "Jaipur");
            assert.equal(pub.body.data.company.accountNumber, undefined);
            assert.equal(pub.body.data.company.ifsc, undefined);
            assert.match(pub.body.data.company.formattedAddress, /Jaipur/);
        });

        await check("admin can update help page and FAQs", async () => {
            const page = await call("PUT", "/admin/content/pages/help", {
                title: "Help & Support",
                body: "Reach our support team for order help.",
                supportHours: "9 AM to 9 PM",
                supportEmail: "",
                supportPhone: "",
            }, admin);
            assert.equal(page.status, 200);
            assert.equal(page.body.data.supportPhone, "9876543210");

            const created = await call("POST", "/admin/content/faqs", {
                question: "Do you deliver on Sunday?",
                answer: "Yes, Sunday delivery is available in selected areas.",
                sortOrder: 6,
                status: "ACTIVE",
            }, admin);
            assert.equal(created.status, 201);

            const hidden = await call("PATCH", `/admin/content/faqs/${created.body.data.id}`, {
                question: "Do you deliver on Sunday?",
                answer: "Yes, Sunday delivery is available in selected areas.",
                sortOrder: 6,
                status: "INACTIVE",
            }, admin);
            assert.equal(hidden.status, 200);

            const pub = await call("GET", "/content");
            assert.equal(pub.body.data.pages.help.supportHours, "9 AM to 9 PM");
            assert.equal(pub.body.data.faqs.some((faq) => faq.question.includes("Sunday")), false);
        });

        await check("staff cannot edit company content", async () => {
            assert.equal((await call("GET", "/admin/content/company", undefined, staff)).status, 403);
            assert.equal((await call("PUT", "/admin/content/company", { companyName: "Nope" }, staff)).status, 403);
        });

        console.log(`\n${passed} content checks passed`);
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
