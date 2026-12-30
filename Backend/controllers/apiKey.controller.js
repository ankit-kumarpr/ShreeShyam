const { ApiError, handle, ok } = require("../utils/apiError");
const { KEY_PATTERN, getGoogleMapsKey, getGoogleMapsStatus, saveGoogleMapsKey } = require("../services/apiKey.service");
const { testGoogleMapsKey } = require("../services/googleLocation.service");

const getApiKeys = handle(async (req, res) => {
    ok(res, "API keys loaded", await getGoogleMapsStatus());
});

const saveApiKeys = handle(async (req, res) => {
    const key = String(req.body.googleMapsApiKey || "").trim();
    if (!KEY_PATTERN.test(key)) throw new ApiError(400, "Enter a valid Google Maps API key");
    await testGoogleMapsKey(key);
    ok(res, "Google Maps API key saved", await saveGoogleMapsKey(key));
});

const testApiKeys = handle(async (req, res) => {
    const key = await getGoogleMapsKey();
    if (!key) throw new ApiError(400, "Save the Google Maps API key first");
    ok(res, "Google Maps API key is working", await testGoogleMapsKey(key));
});

module.exports = { getApiKeys, saveApiKeys, testApiKeys };
