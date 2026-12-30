const mongoose = require("mongoose");

const appSettingSchema = new mongoose.Schema(
    {
        key: { type: String, required: true, unique: true, trim: true },
        googleMapsApiKey: { type: String, default: "" },
        googleMapsApiKeyLast4: { type: String, default: "" },
    },
    { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("AppSetting", appSettingSchema);
