const mongoose = require("mongoose");
const { PAYMENT_STATUSES, PAYMENT_METHODS } = require("../constants/order");

const { ObjectId } = mongoose.Schema.Types;

const attemptSchema = new mongoose.Schema(
    {
        razorpayPaymentId: { type: String, default: null },
        status: { type: String, enum: ["FAILED", "CANCELLED", "CAPTURED"], required: true },
        reason: { type: String, default: "" },
        source: { type: String, enum: ["CLIENT", "GATEWAY", "WEBHOOK"], default: "GATEWAY" },
        at: { type: Date, default: Date.now },
    },
    { _id: false }
);

const paymentSchema = new mongoose.Schema(
    {
        orderId: { type: ObjectId, ref: "Order", required: true, unique: true },
        customerId: { type: ObjectId, ref: "Customer", required: true },
        method: { type: String, enum: PAYMENT_METHODS, required: true },
        status: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },
        amount: { type: Number, required: true, min: 0 },
        amountPaise: { type: Number, required: true, min: 0 },
        currency: { type: String, default: "INR" },
        razorpayOrderId: { type: String, default: null },
        razorpayPaymentId: { type: String, default: null },
        gatewayMethod: { type: String, default: "" },
        gatewayStatus: { type: String, default: "" },
        attempts: { type: [attemptSchema], default: [] },
        retryCount: { type: Number, default: 0 },
        paidAt: { type: Date, default: null },
        collectedBy: { type: ObjectId, ref: "User", default: null },
        collectedByName: { type: String, default: "" },
        refund: {
            type: new mongoose.Schema(
                {
                    status: { type: String, enum: ["REQUESTED", "PROCESSING", "PENDING", "PROCESSED", "FAILED"], required: true },
                    razorpayRefundId: { type: String, default: null },
                    amount: { type: Number, required: true, min: 0 },
                    reason: { type: String, default: "" },
                    error: { type: String, default: "" },
                    requestedAt: { type: Date, default: Date.now },
                    lockedAt: { type: Date, default: null },
                    processedAt: { type: Date, default: null },
                },
                { _id: false }
            ),
            default: null,
        },
    },
    { timestamps: true, versionKey: false }
);

paymentSchema.index({ razorpayOrderId: 1 }, { unique: true, partialFilterExpression: { razorpayOrderId: { $type: "string" } } });
paymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: "string" } } });
paymentSchema.index({ customerId: 1, createdAt: -1 });
paymentSchema.index({ "refund.status": 1 });

module.exports = mongoose.model("Payment", paymentSchema);
