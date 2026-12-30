const mongoose = require("mongoose");

const subCategorySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, trim: true, lowercase: true },
        category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
        image: { type: String, default: null },
        imagePublicId: { type: String, default: null },
        description: { type: String, default: "" },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        sortOrder: { type: Number, default: 0 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true }
);

// slug unique within a category
subCategorySchema.index({ slug: 1, category: 1 }, { unique: true });
subCategorySchema.index({ category: 1, status: 1 });
subCategorySchema.index({ name: "text" });

module.exports = mongoose.model("SubCategory", subCategorySchema);
