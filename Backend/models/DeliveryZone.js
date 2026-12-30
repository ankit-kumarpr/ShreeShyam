const mongoose = require("mongoose");

const pointSchema = new mongoose.Schema(
    {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
    },
    { _id: false }
);

const deliveryZoneSchema = new mongoose.Schema(
    {
        warehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", required: true },
        name: { type: String, required: true, trim: true, maxlength: 80 },
        polygon: {
            type: [pointSchema],
            validate: (points) => Array.isArray(points) && points.length >= 3,
        },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
    },
    { timestamps: true, versionKey: false }
);

deliveryZoneSchema.index({ warehouse: 1, status: 1 });

module.exports = mongoose.model("DeliveryZone", deliveryZoneSchema);
