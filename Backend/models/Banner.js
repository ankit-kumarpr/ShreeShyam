const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
    {
        image: { type: String, required: true },
        imagePublicId: { type: String, default: null },
        type: {
            type: String,
            enum: ["WEBSITE", "APPLICATION", "PROMOTION", "CATEGORY"],
            required: true,
        },
        // CATEGORY banners can be shared by several categories
        categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        sortOrder: { type: Number, default: 0 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true }
);

bannerSchema.index({ type: 1, status: 1, sortOrder: 1 });
bannerSchema.index({ categories: 1 });

module.exports = mongoose.model("Banner", bannerSchema);
