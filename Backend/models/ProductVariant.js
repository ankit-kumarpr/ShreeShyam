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

const productVariantSchema = new mongoose.Schema(
    {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        name: { type: String, required: true, trim: true },
        quantity: { type: Number, required: true, min: 0 },
        unit: { type: String, required: true, trim: true, uppercase: true },
        sku: { type: String, required: true, trim: true, uppercase: true, unique: true },
        barcode: { type: String, trim: true },
        mrp: { type: Number, required: true, min: 0 },
        sellingPrice: { type: Number, required: true, min: 0 },
        discountPercent: { type: Number, default: 0, min: 0 },
        stock: { type: Number, default: 0, min: 0 },
        reservedStock: { type: Number, default: 0, min: 0 },
        lowStockThreshold: { type: Number, default: 5, min: 0 },
        maxOrderQty: { type: Number, default: 10, min: 1 },
        images: { type: [imageSchema], default: [] },
        attributes: { type: [attributeSchema], default: [] },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        sortOrder: { type: Number, default: 0 },
    },
    { timestamps: true }
);

productVariantSchema.index({ product: 1, status: 1, sortOrder: 1 });
productVariantSchema.index({ barcode: 1 }, { unique: true, sparse: true });

productVariantSchema.pre("validate", function () {
    if (this.mrp > 0 && this.sellingPrice > this.mrp) {
        this.invalidate("sellingPrice", "Selling price cannot be greater than MRP");
    }
    this.discountPercent = this.mrp > 0
        ? Math.round(((this.mrp - this.sellingPrice) / this.mrp) * 10000) / 100
        : 0;
});

module.exports = mongoose.model("ProductVariant", productVariantSchema);
