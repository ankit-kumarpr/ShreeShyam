const mongoose = require("mongoose");

const companyProfileSchema = new mongoose.Schema(
    {
        key: { type: String, default: "default", unique: true },
        companyName: { type: String, required: true, trim: true },
        tagline: { type: String, default: "", trim: true },
        logo: { type: String, default: "" },
        logoPublicId: { type: String, default: "" },
        email: { type: String, default: "", trim: true, lowercase: true },
        phone: { type: String, default: "", trim: true },
        alternatePhone: { type: String, default: "", trim: true },
        website: { type: String, default: "", trim: true },
        addressLine1: { type: String, default: "", trim: true },
        addressLine2: { type: String, default: "", trim: true },
        city: { type: String, default: "", trim: true },
        state: { type: String, default: "", trim: true },
        pincode: { type: String, default: "", trim: true },
        country: { type: String, default: "India", trim: true },
        gstNumber: { type: String, default: "", trim: true, uppercase: true },
        accountHolderName: { type: String, default: "", trim: true },
        bankName: { type: String, default: "", trim: true },
        accountNumber: { type: String, default: "", trim: true },
        ifsc: { type: String, default: "", trim: true, uppercase: true },
        branch: { type: String, default: "", trim: true },
        upiId: { type: String, default: "", trim: true },
    },
    { timestamps: true }
);

module.exports = mongoose.model("CompanyProfile", companyProfileSchema);
