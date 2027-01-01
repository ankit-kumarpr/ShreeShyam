const PLATFORMS = ["app", "website"];

// Older app builds send no platform, so anything unrecognised counts as the app.
const resolvePlatform = (value) => (PLATFORMS.includes(value) ? value : "app");
const platformOf = (req) => resolvePlatform(req.query?.platform ?? req.body?.platform);

// Records saved before platform tracking have no value and belong to the app.
const platformFilter = (platform) => (platform === "app" ? { $in: ["app", null] } : platform);

module.exports = { PLATFORMS, resolvePlatform, platformOf, platformFilter };
