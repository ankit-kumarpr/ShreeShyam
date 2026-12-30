const amount = (name, fallback = 0) => {
    const raw = process.env[name];
    if (raw === undefined || raw === "") return fallback;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
};

const flag = (name, fallback = false) => {
    const raw = process.env[name];
    if (raw === undefined || raw === "") return fallback;
    return ["true", "1", "yes"].includes(String(raw).trim().toLowerCase());
};

const checkoutConfig = () => ({
    deliveryCharge: amount("DELIVERY_CHARGE", 0),
    // 0 disables the free-delivery threshold
    freeDeliveryThreshold: amount("FREE_DELIVERY_THRESHOLD", 0),
    handlingCharge: amount("HANDLING_CHARGE", 0),
    // Existing pricing adds GST on top of the selling price
    gstInclusive: flag("GST_INCLUSIVE", false),
    codEnabled: flag("COD_ENABLED", true),
    codMaxAmount: amount("COD_MAX_AMOUNT", 0),
    reservationMinutes: Math.max(5, amount("PAYMENT_RESERVATION_MINUTES", 30)),
});

module.exports = { checkoutConfig };
