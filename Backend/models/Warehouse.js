const mongoose = require("mongoose");

const warehouseSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 80 },
        code: { type: String, required: true, trim: true, uppercase: true, unique: true, maxlength: 20 },
        phone: { type: String, default: "", trim: true },
        address: { type: String, default: "", trim: true, maxlength: 200 },
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
    },
    { timestamps: true, versionKey: false }
);

warehouseSchema.index({ status: 1, name: 1 });

module.exports = mongoose.model("Warehouse", warehouseSchema);
