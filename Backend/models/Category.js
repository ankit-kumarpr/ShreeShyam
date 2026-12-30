const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, unique: true },
        slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
        image: { type: String, default: null },        // Cloudinary URL
        imagePublicId: { type: String, default: null },
        description: { type: String, default: "" },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        sortOrder: { type: Number, default: 0 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true }
);

categorySchema.index({ name: "text" });
categorySchema.index({ status: 1 });

module.exports = mongoose.model("Category", categorySchema);
