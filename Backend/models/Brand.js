const mongoose = require("mongoose");

const brandSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, unique: true },
        slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
        description: { type: String, default: "" },
        logo: { type: String, default: null },
        logoPublicId: { type: String, default: null },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        sortOrder: { type: Number, default: 0 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true }
);

brandSchema.index({ status: 1, sortOrder: 1 });
brandSchema.index({ name: "text" });

module.exports = mongoose.model("Brand", brandSchema);
