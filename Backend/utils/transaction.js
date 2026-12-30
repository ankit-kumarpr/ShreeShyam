const mongoose = require("mongoose");

// Runs fn inside a MongoDB transaction. The driver retries transient conflicts,
// so fn must be safe to run more than once and must not call external services.
const withTransaction = async (fn) => {
    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(
            async () => {
                result = await fn(session);
            },
            { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, readPreference: "primary" }
        );
        return result;
    } finally {
        await session.endSession();
    }
};

// Serialises transactions that share a key by writing to one lock document.
const withLockedTransaction = async (key, fn) => {
    const Counter = require("../models/Counter");
    const _id = `lock:${key}`;
    try {
        await Counter.updateOne({ _id }, { $setOnInsert: { seq: 0 } }, { upsert: true });
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
    return withTransaction(async (session) => {
        await Counter.updateOne({ _id }, { $inc: { seq: 1 } }, { session });
        return fn(session);
    });
};

module.exports = { withTransaction, withLockedTransaction };
