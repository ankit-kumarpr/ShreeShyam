const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { PLATFORMS } = require("../constants/platform");

const CUSTOMER_STATUSES = ["PENDING", "ACTIVE", "INACTIVE", "BLOCKED"];

const customerSchema = new mongoose.Schema(
    {
        customerId: { type: String, required: true, unique: true, immutable: true },
        name: { type: String, required: true, trim: true, maxlength: 80 },
        phone: { type: String, required: true, unique: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, default: null, select: false },
        accountStatus: { type: String, enum: CUSTOMER_STATUSES, default: "PENDING" },
        setupTokenHash: { type: String, default: null, select: false },
        setupTokenExpiresAt: { type: Date, default: null, select: false },
        refreshTokenHash: { type: String, default: null, select: false },
        lastLoginAt: { type: Date, default: null },
        // Customers created before this field existed all came from the app.
        registeredFrom: { type: String, enum: PLATFORMS, default: "app" },
        lastLoginFrom: { type: String, enum: [...PLATFORMS, null], default: null },
        avatar: { type: String, default: null },
        avatarPublicId: { type: String, default: null },
    },
    { timestamps: true }
);

customerSchema.index({ setupTokenHash: 1 }, { partialFilterExpression: { setupTokenHash: { $type: "string" } } });

customerSchema.statics.hashPassword = async (plain) => bcrypt.hash(plain, await bcrypt.genSalt(10));

customerSchema.methods.matchPassword = async function (plain) {
    if (!this.passwordHash) return false;
    return bcrypt.compare(plain, this.passwordHash);
};

customerSchema.methods.toProfile = function () {
    return {
        id: this._id,
        customerId: this.customerId,
        name: this.name,
        phone: this.phone,
        email: this.email,
        avatar: this.avatar || null,
        accountStatus: this.accountStatus,
        createdAt: this.createdAt,
    };
};

module.exports = mongoose.model("Customer", customerSchema);
