const mongoose = require("mongoose");

const appPageSchema = new mongoose.Schema(
    {
        slug: { type: String, required: true, unique: true, enum: ["about", "terms", "privacy", "refund", "shipping", "help"] },
        title: { type: String, required: true, trim: true },
        tagline: { type: String, default: "", trim: true },
        body: { type: String, default: "", trim: true },
        mission: { type: String, default: "", trim: true },
        vision: { type: String, default: "", trim: true },
        whyChoose: { type: String, default: "", trim: true },
        supportHours: { type: String, default: "", trim: true },
        supportEmail: { type: String, default: "", trim: true, lowercase: true },
        supportPhone: { type: String, default: "", trim: true },
    },
    { timestamps: true }
);

module.exports = mongoose.model("AppPage", appPageSchema);
