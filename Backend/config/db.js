const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGOURL, {
            maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 20,
            minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE) || 2,
            serverSelectionTimeoutMS: 10000,
        });
        console.log("✅ MongoDB database connected successfully.");
    } catch (error) {
        console.error("❌ MongoDB connection error:", error.message);
        process.exit(1);
    }
};

module.exports = { connectDB };