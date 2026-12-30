require("dotenv").config();
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const compression = require("compression");
const { connectDB } = require("./config/db");
const setupSwagger = require("./config/swagger");
const { invalidateCatalog } = require("./utils/cache");

const app = express();

app.set("trust proxy", 1);

connectDB();
setupSwagger(app);

app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", "data:", "blob:"],
                connectSrc: ["'self'"],
                fontSrc: ["'self'"],
                objectSrc: ["'none'"],
                frameSrc: ["'none'"],
                upgradeInsecureRequests: [],
            },
        },
        crossOriginEmbedderPolicy: false,
        crossOriginResourcePolicy: { policy: "cross-origin" },
        hsts: {
            maxAge: 31536000,
            includeSubDomains: true,
            preload: true,
        },
        referrerPolicy: { policy: "strict-origin-when-cross-origin" },
        noSniff: true,
        xssFilter: true,
        hidePoweredBy: true,
        frameguard: { action: "deny" },
    })
);

const defaultOrigins = ["http://localhost:3000", "http://localhost:5173", "http://localhost:8081"];

const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean)
    : process.env.NODE_ENV === "production"
      ? []
      : defaultOrigins;

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin) return callback(null, true);
            const cleanOrigin = origin.trim().replace(/\/+$/, "");
            if (allowedOrigins.includes(cleanOrigin)) {
                return callback(null, true);
            }
            return callback(new Error(`CORS policy: origin '${origin}' is not allowed`));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "Accept"],
        exposedHeaders: ["X-RateLimit-Limit", "X-RateLimit-Remaining"],
        maxAge: 86400,
    })
);

app.use(compression({ level: 6, threshold: 1024 }));
// Razorpay signs the raw request body, so this route must run before JSON parsing.
app.post(
    "/api/v1/payments/razorpay/webhook",
    rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }),
    express.raw({ type: "*/*", limit: "1mb" }),
    require("./controllers/paymentWebhook.controller").razorpayWebhook
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const isPublicCatalogRead = (req) =>
    req.method === "GET" &&
    (req.path === "/api/v1/health" ||
        req.path.startsWith("/api/v1/products/public") ||
        req.path.startsWith("/api/v1/categories/public") ||
        req.path.startsWith("/api/v1/banners/public") ||
        req.path.startsWith("/api/v1/content"));

const globalLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests from this IP, please try again after 10 minutes",
    },
    skip: isPublicCatalogRead,
});
const publicReadLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many catalog requests from this IP, please try again shortly",
    },
    skip: (req) => req.path === "/api/v1/health",
});
app.use(globalLimiter);
app.use((req, res, next) => (isPublicCatalogRead(req) ? publicReadLimiter(req, res, next) : next()));

const catalogWritePath = /^\/api\/v1\/(products|categories|brands|banners|admin\/warehouses|orders|admin\/orders)/;
app.use((req, res, next) => {
    if (!["POST", "PATCH", "PUT", "DELETE"].includes(req.method) || !catalogWritePath.test(req.path)) return next();
    res.on("finish", () => {
        if (res.statusCode < 400) invalidateCatalog().catch(() => {});
    });
    next();
});

app.use("/api/v1/auth",       require("./routes/auth.routes"));
app.use("/api/v1/admin/orders", require("./routes/adminOrder.routes"));
app.use("/api/v1/admin/customers", require("./routes/adminCustomer.routes"));
app.use("/api/v1/admin/content", require("./routes/adminContent.routes"));
app.use("/api/v1/admin/api-keys", require("./routes/adminApiKey.routes"));
app.use("/api/v1/admin/warehouses", require("./routes/adminWarehouse.routes"));
app.use("/api/v1/admin",      require("./routes/admin.routes"));
app.use("/api/v1/content",    require("./routes/content.routes"));
app.use("/api/v1/location",   require("./routes/location.routes"));
app.use("/api/v1/categories", require("./routes/category.routes"));
app.use("/api/v1/banners",    require("./routes/banner.routes"));
app.use("/api/v1/brands",     require("./routes/brand.routes"));
app.use("/api/v1/products",   require("./routes/product.routes"));
app.use("/api/v1/coupons",    require("./routes/coupon.routes"));
app.use("/api/v1/customers",  require("./routes/customer.routes"));
app.use("/api/v1/orders",     require("./routes/order.routes"));

app.get("/api/v1/health", (req, res) => {
    const mongoose = require("mongoose");
    const databaseUp = mongoose.connection.readyState === 1;
    res.status(databaseUp ? 200 : 503).json({
        success: databaseUp,
        message: databaseUp ? "API is running" : "Database is unavailable",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        database: databaseUp ? "up" : "down",
    });
});

app.use((req, res) => {
    res.status(404).json({ success: false, message: "Route not found" });
});

app.use((err, req, res, next) => {
    if (err.message && err.message.startsWith("CORS policy")) {
        return res.status(403).json({ success: false, message: err.message });
    }

    if (err.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: process.env.NODE_ENV === "production" ? "Invalid ID" : `Invalid ${err.path}: '${err.value}' is not a valid ID`,
        });
    }

    if (err.code === 11000) {
        const field = Object.keys(err.keyValue || {})[0] || "field";
        return res.status(409).json({
            success: false,
            message:
                process.env.NODE_ENV === "production"
                    ? "This record already exists"
                    : `Duplicate value: '${err.keyValue?.[field]}' already exists for ${field}`,
        });
    }

    if (err.name === "ValidationError") {
        const messages = Object.values(err.errors).map((e) => e.message);
        return res.status(400).json({
            success: false,
            message: messages.join(", "),
        });
    }

    if (err.name === "JsonWebTokenError") {
        return res.status(401).json({ success: false, message: "Invalid token" });
    }
    if (err.name === "TokenExpiredError") {
        return res.status(401).json({ success: false, message: "Token expired", code: "TOKEN_EXPIRED" });
    }

    const status = err.status || err.statusCode || 500;
    console.error(`[${new Date().toISOString()}] ERROR ${status}:`, err.stack || err.message);

    res.status(status).json({
        success: false,
        message:
            process.env.NODE_ENV === "production"
                ? "Internal Server Error"
                : err.message || "Internal Server Error",
    });
});

module.exports = app;
