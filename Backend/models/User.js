const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const addressSchema = new mongoose.Schema(
    {
        city:     { type: String, required: true },
        state:    { type: String, required: true },
        pincode:  { type: String, required: true },
        locality: { type: String, required: true },
        street:   { type: String, required: true },
        landmark: { type: String },
    },
    { _id: false }
);

const employeeDocumentSchema = new mongoose.Schema(
    {
        name:         { type: String, required: true, trim: true },
        url:          { type: String, required: true },
        originalName: { type: String, default: "" },
        mimeType:     { type: String, default: "" },
        size:         { type: Number, default: 0 },
        uploadedAt:   { type: Date, default: Date.now },
    },
    { _id: true }
);

const userSchema = new mongoose.Schema(
    {
        name:  { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        phone: { type: String, required: true, unique: true, trim: true },
        password: { type: String, required: true },

        /**
         * ADMIN    — company owner / admin user. Created via /auth/admin/register.
         *            isSuperAdmin:true gives full bypass.
         * EMPLOYEE — company staff. Created by Admin via /admin/staff.
         *            Must have department + designation.
         *            Permissions come from designation template ± permissionOverrides.
         */
        userType: {
            type: String,
            enum: ["ADMIN", "EMPLOYEE"],
            required: true,
        },

        status: {
            type: String,
            enum: ["ACTIVE", "INACTIVE", "BLOCKED"],
            default: "ACTIVE",
        },

        address: { type: addressSchema, required: true },

        /** Only meaningful for EMPLOYEE — required at the app layer */
        department: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Department",
            default: null,
        },
        designation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Designation",
            default: null,
        },

        /**
         * ADMIN only. true  → all permissions bypassed (super admin).
         *                     Default undefined so first resolvePermissions call
         *                     auto-promotes ADMINs that have no designation/overrides.
         * EMPLOYEE           Always false — permissions come from designation.
         */
        isSuperAdmin: {
            type: Boolean,
            default: undefined,
        },

        /**
         * Per-user micro-overrides on top of designation template.
         * grant → extra allow keys beyond designation.
         * deny  → strip even if designation has it.
         * Both are only meaningful for EMPLOYEE (and non-super ADMINs).
         */
        permissionOverrides: {
            grant: { type: [String], default: [] },
            deny:  { type: [String], default: [] },
        },

        /** Named documents: Aadhaar, offer letter, certificates — image or PDF */
        documents: {
            type: [employeeDocumentSchema],
            default: [],
        },

        refreshToken: { type: String, select: false },

        /** Who created this user */
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    { timestamps: true }
);

// ─── Password hashing ─────────────────────────────────────────────────────────
userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
    return bcrypt.compare(enteredPassword, this.password);
};

// ─── Useful indexes ───────────────────────────────────────────────────────────
userSchema.index({ userType: 1, status: 1 });
userSchema.index({ department: 1 });
userSchema.index({ designation: 1 });

module.exports = mongoose.model("User", userSchema);
