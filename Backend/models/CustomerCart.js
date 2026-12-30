const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema(
    {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        variant: { type: mongoose.Schema.Types.ObjectId, ref: "ProductVariant", required: true },
        quantity: { type: Number, required: true, min: 1 },
    },
    { _id: true, timestamps: { createdAt: true, updatedAt: false } }
);

const customerCartSchema = new mongoose.Schema(
    {
        customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true, unique: true },
        items: { type: [cartItemSchema], default: [] },
        // Recent merge request ids, so a retried merge is not applied twice
        appliedMerges: { type: [String], default: [] },
        revision: { type: Number, default: 0 },
    },
    { timestamps: true, versionKey: false }
);

customerCartSchema.index({ "items.product": 1 });
customerCartSchema.index({ "items.variant": 1 });

module.exports = mongoose.model("CustomerCart", customerCartSchema);
