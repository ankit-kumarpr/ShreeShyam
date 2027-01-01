const mongoose = require("mongoose");
const { ORDER_STATUSES, PAYMENT_STATUSES, PAYMENT_METHODS } = require("../constants/order");
const { PLATFORMS } = require("../constants/platform");
const { addressFields } = require("./CustomerAddress");

const { ObjectId } = mongoose.Schema.Types;
const money = { type: Number, required: true, min: 0, default: 0 };

const orderItemSchema = new mongoose.Schema(
    {
        productId: { type: ObjectId, ref: "Product", required: true },
        variantId: { type: ObjectId, ref: "ProductVariant", required: true },
        productName: { type: String, required: true },
        productImage: { type: String, default: null },
        variantName: { type: String, required: true },
        packQuantity: { type: Number, default: 0 },
        unit: { type: String, default: "" },
        sku: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: money,
        discount: money,
        finalPrice: money,
        itemTotal: money,
        gstPercent: { type: Number, default: 0, min: 0, max: 100 },
        taxAmount: money,
    },
    { _id: false }
);

const addressSnapshotSchema = new mongoose.Schema(
    { addressId: { type: ObjectId, required: true }, ...addressFields },
    { _id: false }
);

const customerSnapshotSchema = new mongoose.Schema(
    {
        customerCode: { type: String, default: "" },
        name: { type: String, required: true },
        phone: { type: String, required: true },
        email: { type: String, default: "" },
    },
    { _id: false }
);

const timelineSchema = new mongoose.Schema(
    {
        type: { type: String, enum: ["ORDER", "PAYMENT"], default: "ORDER" },
        status: { type: String, required: true },
        note: { type: String, default: "" },
        actor: { type: String, enum: ["CUSTOMER", "ADMIN", "SYSTEM", "GATEWAY"], default: "SYSTEM" },
        actorId: { type: ObjectId, default: null },
        actorName: { type: String, default: "" },
        at: { type: Date, default: Date.now },
    },
    { _id: false }
);

const orderSchema = new mongoose.Schema(
    {
        orderNumber: { type: String, required: true, unique: true, immutable: true },
        customerId: { type: ObjectId, ref: "Customer", required: true, immutable: true },
        customer: { type: customerSnapshotSchema, required: true },
        items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
        deliveryAddressSnapshot: { type: addressSnapshotSchema, required: true },
        warehouse: { type: ObjectId, ref: "Warehouse", default: null },
        warehouseName: { type: String, default: "" },
        zone: { type: ObjectId, ref: "DeliveryZone", default: null },
        zoneName: { type: String, default: "" },

        subtotal: money,
        productDiscount: money,
        couponDiscount: money,
        discountAmount: money,
        deliveryCharge: money,
        handlingCharge: money,
        taxAmount: money,
        taxInclusive: { type: Boolean, default: false },
        grandTotal: money,
        currency: { type: String, default: "INR" },

        coupon: {
            type: new mongoose.Schema(
                {
                    couponId: { type: ObjectId, ref: "Coupon", required: true },
                    code: { type: String, required: true },
                    title: { type: String, default: "" },
                },
                { _id: false }
            ),
            default: null,
        },

        placedFrom: { type: String, enum: PLATFORMS, default: "app", immutable: true },
        paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true, immutable: true },
        paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },
        orderStatus: { type: String, enum: ORDER_STATUSES, default: "PENDING" },
        razorpayOrderId: { type: String, default: null },

        inventoryState: { type: String, enum: ["DEDUCTED", "RELEASED"], required: true },
        reservationExpiresAt: { type: Date, default: null },

        idempotencyKey: { type: String, required: true, immutable: true },
        requestHash: { type: String, required: true, immutable: true },

        timeline: { type: [timelineSchema], default: [] },
        cancellation: {
            type: new mongoose.Schema(
                {
                    reason: { type: String, default: "" },
                    by: { type: String, enum: ["CUSTOMER", "ADMIN", "SYSTEM"], required: true },
                    at: { type: Date, default: Date.now },
                },
                { _id: false }
            ),
            default: null,
        },
        paidAt: { type: Date, default: null },
        deliveredAt: { type: Date, default: null },
        deliveryCode: { type: String, default: null },
    },
    { timestamps: true, versionKey: false }
);

orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ paymentMethod: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ razorpayOrderId: 1 }, { unique: true, partialFilterExpression: { razorpayOrderId: { $type: "string" } } });
orderSchema.index({ inventoryState: 1, reservationExpiresAt: 1 });
orderSchema.index({ "coupon.couponId": 1, customerId: 1 });
orderSchema.index({ "customer.phone": 1 });

module.exports = mongoose.model("Order", orderSchema);
