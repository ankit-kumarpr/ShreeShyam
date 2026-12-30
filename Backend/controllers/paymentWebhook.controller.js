const crypto = require("crypto");
const Payment = require("../models/Payment");
const WebhookEvent = require("../models/WebhookEvent");
const razorpay = require("../services/razorpay.service");
const orders = require("../services/order.service");

const HANDLED = new Set(["payment.authorized", "payment.captured", "payment.failed", "order.paid", "refund.processed", "refund.failed"]);

const claim = async (eventId, doc) => {
    try {
        await WebhookEvent.create({ eventId, ...doc });
        return "claimed";
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
    const stale = new Date(Date.now() - 2 * 60 * 1000);
    const retaken = await WebhookEvent.findOneAndUpdate(
        { eventId, $or: [{ status: "FAILED" }, { status: "PROCESSING", updatedAt: { $lt: stale } }] },
        { $set: { status: "PROCESSING", error: "" }, $inc: { attempts: 1 } }
    );
    if (retaken) return "claimed";
    const existing = await WebhookEvent.findOne({ eventId }).lean();
    return existing?.status === "PROCESSED" ? "done" : "busy";
};

const handleEvent = async (event, payload) => {
    const paymentEntity = payload?.payment?.entity;
    const refundEntity = payload?.refund?.entity;
    const orderEntity = payload?.order?.entity;

    if (event.startsWith("refund.")) {
        const paymentId = refundEntity?.payment_id || paymentEntity?.id;
        const payment = paymentId && (await Payment.findOne({ razorpayPaymentId: paymentId }).lean());
        if (!payment?.refund) return;
        // Confirm the refund state with the gateway before applying it.
        const refunds = await razorpay.fetchRefunds(paymentId);
        const refund = refunds.find((r) => r.id === refundEntity?.id);
        if (refund) await orders.applyRefundState(payment._id, refund);
        return;
    }

    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const payment = razorpayOrderId && (await Payment.findOne({ razorpayOrderId }).lean());
    if (!payment) return;

    if (paymentEntity?.id) {
        const verified = await razorpay.fetchPayment(paymentEntity.id);
        if (verified.order_id !== razorpayOrderId) return;
        await orders.settleGatewayPayment(payment.orderId, verified, "WEBHOOK");
    } else {
        await orders.reconcilePayment(payment.orderId, "WEBHOOK");
    }
};

const razorpayWebhook = async (req, res, next) => {
    try {
        if (!process.env.RAZORPAY_WEBHOOK_SECRET)
            return res.status(503).json({ success: false, message: "Webhook is not configured", code: "WEBHOOK_UNAVAILABLE" });

        const raw = Buffer.isBuffer(req.body) ? req.body : null;
        if (!raw || !razorpay.verifyWebhookSignature(raw, req.get("x-razorpay-signature")))
            return res.status(400).json({ success: false, message: "Invalid webhook signature", code: "INVALID_SIGNATURE" });

        let body;
        try {
            body = JSON.parse(raw.toString("utf8"));
        } catch {
            return res.status(400).json({ success: false, message: "Invalid webhook payload", code: "INVALID_PAYLOAD" });
        }

        const event = String(body?.event || "");
        if (!HANDLED.has(event)) return res.json({ success: true, message: "Event ignored" });

        const eventId = req.get("x-razorpay-event-id") || crypto.createHash("sha256").update(raw).digest("hex");
        const paymentEntity = body.payload?.payment?.entity;
        const state = await claim(eventId, {
            event,
            razorpayOrderId: paymentEntity?.order_id || body.payload?.order?.entity?.id || null,
            razorpayPaymentId: paymentEntity?.id || body.payload?.refund?.entity?.payment_id || null,
        });
        if (state === "done") return res.json({ success: true, message: "Event already processed" });
        if (state === "busy") return res.status(409).json({ success: false, message: "Event is being processed" });

        try {
            await handleEvent(event, body.payload);
            await WebhookEvent.updateOne({ eventId }, { $set: { status: "PROCESSED" } });
        } catch (error) {
            console.error(`[${new Date().toISOString()}] Razorpay webhook ${event} failed:`, error.message);
            await WebhookEvent.updateOne({ eventId }, { $set: { status: "FAILED", error: String(error.message).slice(0, 300) } });
            return res.status(500).json({ success: false, message: "Webhook processing failed" });
        }
        res.json({ success: true, message: "Webhook processed" });
    } catch (error) {
        next(error);
    }
};

module.exports = { razorpayWebhook };
