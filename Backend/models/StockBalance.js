const mongoose = require("mongoose");

const stockBalanceSchema = new mongoose.Schema(
    {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        variant: { type: mongoose.Schema.Types.ObjectId, ref: "ProductVariant", required: true },
        warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
        stock: { type: Number, default: 0, min: 0 },
        reservedStock: { type: Number, default: 0, min: 0 },
        lowStockThreshold: { type: Number, default: 5, min: 0 },
    },
    { timestamps: true, versionKey: false }
);

stockBalanceSchema.index({ variant: 1, warehouse: 1 }, { unique: true });
stockBalanceSchema.index({ warehouse: 1, stock: 1 });
stockBalanceSchema.index({ product: 1 });

module.exports = mongoose.model("StockBalance", stockBalanceSchema);
