const mongoose = require("mongoose");

const ADDRESS_TYPES = ["HOME", "WORK", "OTHER"];

const addressFields = {
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true },
    houseNumber: { type: String, required: true, trim: true, maxlength: 100 },
    street: { type: String, required: true, trim: true, maxlength: 150 },
    area: { type: String, required: true, trim: true, maxlength: 120 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    pincode: { type: String, required: true, trim: true },
    landmark: { type: String, default: "", trim: true, maxlength: 120 },
    type: { type: String, enum: ADDRESS_TYPES, default: "HOME" },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
};

const customerAddressSchema = new mongoose.Schema(
    {
        customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
        ...addressFields,
        isDefault: { type: Boolean, default: false },
    },
    { timestamps: true, versionKey: false }
);

customerAddressSchema.index({ customer: 1, createdAt: -1 });
customerAddressSchema.index(
    { customer: 1, isDefault: 1 },
    { unique: true, partialFilterExpression: { isDefault: true }, name: "one_default_address" }
);

const CustomerAddress = mongoose.model("CustomerAddress", customerAddressSchema);
module.exports = CustomerAddress;
module.exports.ADDRESS_TYPES = ADDRESS_TYPES;
module.exports.ADDRESS_FIELD_NAMES = Object.keys(addressFields);
module.exports.addressFields = addressFields;
