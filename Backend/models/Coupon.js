const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
    {
        code: { type: String, required: true, trim: true, uppercase: true, unique: true },
        title: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        discountType: { type: String, enum: ["PERCENT", "FIXED"], required: true },
        discountValue: { type: Number, required: true, min: 0 },
        maxDiscountAmount: { type: Number, default: null, min: 0 },
        minOrderAmount: { type: Number, default: 0, min: 0 },
        startDate: { type: Date, default: Date.now },
        endDate: { type: Date, default: null },
        usageLimit: { type: Number, default: 0, min: 0 },
        perUserLimit: { type: Number, default: 1, min: 0 },
        usedCount: { type: Number, default: 0, min: 0 },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true }
);

couponSchema.index({ status: 1, startDate: 1, endDate: 1 });
couponSchema.index({ discountType: 1 });

module.exports = mongoose.model("Coupon", couponSchema);
