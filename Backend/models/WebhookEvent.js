const mongoose = require("mongoose");

const webhookEventSchema = new mongoose.Schema(
    {
        eventId: { type: String, required: true, unique: true },
        event: { type: String, required: true },
        status: { type: String, enum: ["PROCESSING", "PROCESSED", "FAILED"], default: "PROCESSING" },
        razorpayOrderId: { type: String, default: null },
        razorpayPaymentId: { type: String, default: null },
        error: { type: String, default: "" },
        attempts: { type: Number, default: 1 },
    },
    { timestamps: true, versionKey: false }
);

webhookEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

module.exports = mongoose.model("WebhookEvent", webhookEventSchema);
