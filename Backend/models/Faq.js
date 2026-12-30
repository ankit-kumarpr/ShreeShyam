const mongoose = require("mongoose");

const faqSchema = new mongoose.Schema(
    {
        question: { type: String, required: true, trim: true },
        answer: { type: String, required: true, trim: true },
        sortOrder: { type: Number, default: 0 },
        status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
    },
    { timestamps: true }
);

faqSchema.index({ status: 1, sortOrder: 1, createdAt: 1 });

module.exports = mongoose.model("Faq", faqSchema);
