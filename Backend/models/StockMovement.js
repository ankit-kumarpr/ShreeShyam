const mongoose = require("mongoose");

const stockMovementSchema = new mongoose.Schema(
    {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        variant: { type: mongoose.Schema.Types.ObjectId, ref: "ProductVariant", required: true },
        type: {
            type: String,
            enum: ["PRODUCTION_IN", "TRANSFER", "ORDER_DEDUCT", "ORDER_RELEASE", "ADJUST"],
            required: true,
        },
        quantity: { type: Number, required: true, min: 1 },
        fromWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
        toWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
        fromProduction: { type: Boolean, default: false },
        toProduction: { type: Boolean, default: false },
        note: { type: String, default: "", trim: true, maxlength: 200 },
        actorName: { type: String, default: "" },
    },
    { timestamps: true, versionKey: false }
);

stockMovementSchema.index({ createdAt: -1 });
stockMovementSchema.index({ variant: 1, createdAt: -1 });

module.exports = mongoose.model("StockMovement", stockMovementSchema);
