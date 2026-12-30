const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
    {
        url: { type: String, required: true },
        publicId: { type: String, default: null },
        isPrimary: { type: Boolean, default: false },
        sortOrder: { type: Number, default: 0 },
    },
    { _id: true }
);

const attributeSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        value: { type: String, required: true, trim: true },
    },
    { _id: false }
);

const productSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
        shortDescription: { type: String, default: "", trim: true },
        description: { type: String, default: "" },
        category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
        subCategory: { type: mongoose.Schema.Types.ObjectId, ref: "SubCategory", default: null },
        brand: { type: mongoose.Schema.Types.ObjectId, ref: "Brand", default: null },
        productType: { type: String, enum: ["SIMPLE", "VARIABLE"], required: true, default: "SIMPLE" },
        images: { type: [imageSchema], default: [] },
        tags: { type: [String], default: [] },
        attributes: { type: [attributeSchema], default: [] },
        gstPercent: { type: Number, default: 0, min: 0, max: 100 },
        isFeatured: { type: Boolean, default: false },
        status: { type: String, enum: ["ACTIVE", "INACTIVE", "DRAFT"], default: "DRAFT" },
        visibility: {
            website: { type: Boolean, default: true },
            app: { type: Boolean, default: true },
        },
        seoTitle: { type: String, default: "", trim: true },
        seoDescription: { type: String, default: "", trim: true },
        sortOrder: { type: Number, default: 0 },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true }
);

productSchema.index({ category: 1, status: 1 });
productSchema.index({ subCategory: 1, status: 1 });
productSchema.index({ brand: 1, status: 1 });
productSchema.index({ status: 1, "visibility.website": 1 });
productSchema.index({ status: 1, "visibility.app": 1 });
productSchema.index({ status: 1, "visibility.app": 1, category: 1, sortOrder: 1, createdAt: -1 });
productSchema.index({ name: "text", tags: "text" });

module.exports = mongoose.model("Product", productSchema);
