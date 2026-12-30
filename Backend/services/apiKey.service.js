const crypto = require("crypto");
const AppSetting = require("../models/AppSetting");
const { ApiError } = require("../utils/apiError");

const SETTING_KEY = "google-maps";
const KEY_PATTERN = /^AIza[0-9A-Za-z_-]{20,}$/;

const encryptionKey = () => {
    const secret = process.env.API_KEY_ENCRYPTION_SECRET || process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new ApiError(500, "API key storage is not configured");
    return crypto.createHash("sha256").update(String(secret)).digest();
};

const encrypt = (plain) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
};

const decrypt = (payload) => {
    const [iv, tag, data] = String(payload || "").split(".");
    if (!iv || !tag || !data) return "";
    const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
};

const maskKey = (last4) => (last4 ? `AIza••••••••${last4}` : "");

const getSetting = () => AppSetting.findOne({ key: SETTING_KEY });

const getGoogleMapsKey = async () => {
    const setting = await getSetting().lean();
    if (!setting?.googleMapsApiKey) return "";
    try {
        return decrypt(setting.googleMapsApiKey);
    } catch {
        throw new ApiError(500, "Saved Google Maps API key could not be read");
    }
};

const getGoogleMapsStatus = async () => {
    const setting = await getSetting().lean();
    return {
        googleMapsConfigured: Boolean(setting?.googleMapsApiKey),
        googleMapsKeyMasked: maskKey(setting?.googleMapsApiKeyLast4 || ""),
        updatedAt: setting?.updatedAt || null,
    };
};

const saveGoogleMapsKey = async (raw) => {
    const key = String(raw || "").trim();
    if (!KEY_PATTERN.test(key)) throw new ApiError(400, "Enter a valid Google Maps API key");
    await AppSetting.findOneAndUpdate(
        { key: SETTING_KEY },
        {
            key: SETTING_KEY,
            googleMapsApiKey: encrypt(key),
            googleMapsApiKeyLast4: key.slice(-4),
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    return getGoogleMapsStatus();
};

module.exports = {
    KEY_PATTERN,
    getGoogleMapsKey,
    getGoogleMapsStatus,
    saveGoogleMapsKey,
};
