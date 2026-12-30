const http = require("http");
const mongoose = require("mongoose");
const app = require("./app");
const Counter = require("./models/Counter");
const { initCache, closeCache } = require("./utils/cache");

const PORT = process.env.PORT || 5500;

const requireProductionEnv = () => {
    if (process.env.NODE_ENV !== "production") return;
    const missing = ["MONGOURL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "ALLOWED_ORIGINS"].filter(
        (key) => !String(process.env[key] || "").trim()
    );
    if (missing.length) {
        console.error(`Missing required production environment variables: ${missing.join(", ")}`);
        process.exit(1);
    }
};

requireProductionEnv();

const server = http.createServer(app);
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

const { runMaintenance } = require("./services/order.service");
let maintaining = false;

const claimMaintenanceLock = async () => {
    const now = Date.now();
    try {
        await Counter.updateOne({ _id: "lock:maintenance" }, { $setOnInsert: { seq: 0, lockedUntil: 0 } }, { upsert: true });
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
    const claimed = await Counter.findOneAndUpdate(
        { _id: "lock:maintenance", lockedUntil: { $lte: now } },
        { $set: { lockedUntil: now + 50000 } },
        { returnDocument: "after" }
    );
    return Boolean(claimed);
};

const maintenance = setInterval(async () => {
    if (maintaining) return;
    maintaining = true;
    try {
        if (await claimMaintenanceLock()) await runMaintenance();
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Order maintenance failed:`, error.message);
    } finally {
        maintaining = false;
    }
}, 60 * 1000);
maintenance.unref();

initCache()
    .then((cache) => {
        console.log(`Catalog cache ready [${cache.mode}]`);
        server.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV || "development"}]`);
        });
    })
    .catch((error) => {
        console.error("Cache startup failed:", error.message);
        process.exit(1);
    });

process.on("unhandledRejection", (reason) => {
    console.error(`[${new Date().toISOString()}] UNHANDLED REJECTION:`, reason);
    server.close(() => {
        console.error("Server closed due to unhandled rejection. Exiting...");
        process.exit(1);
    });
});

process.on("uncaughtException", (err) => {
    console.error(`[${new Date().toISOString()}] UNCAUGHT EXCEPTION:`, err.stack || err.message);
    server.close(() => {
        console.error("Server closed due to uncaught exception. Exiting...");
        process.exit(1);
    });
});

const shutdown = (signal) => {
    console.log(`[${new Date().toISOString()}] ${signal} received. Shutting down gracefully...`);
    clearInterval(maintenance);
    server.close(async () => {
        try {
            await closeCache();
            await mongoose.disconnect();
        } catch (error) {
            console.error(`[${new Date().toISOString()}] Shutdown cleanup failed:`, error.message);
        }
        console.log("Server closed. Goodbye.");
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
