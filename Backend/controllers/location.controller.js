const { ApiError, handle, ok } = require("../utils/apiError");
const { searchPlaces, placeDetails, reverseGeocode, geocodeAddress } = require("../services/googleLocation.service");

const search = handle(async (req, res) => {
    const query = String(req.query.q || "").trim();
    if (query.length < 2) throw new ApiError(400, "Type at least 2 characters to search");
    if (query.length > 120) throw new ApiError(400, "Search text is too long");
    ok(res, "Places loaded", await searchPlaces(query));
});

const place = handle(async (req, res) => {
    const placeId = String(req.params.placeId || "").trim();
    if (placeId.length < 8 || placeId.length > 256 || placeId.includes("/")) throw new ApiError(400, "Invalid place");
    ok(res, "Place loaded", await placeDetails(placeId));
});

const geocode = handle(async (req, res) => {
    const query = String(req.query.q || "").trim();
    if (query.length < 2) throw new ApiError(400, "Type at least 2 characters to search");
    if (query.length > 120) throw new ApiError(400, "Search text is too long");
    ok(res, "Address located", await geocodeAddress(query));
});

const reverse = handle(async (req, res) => {
    const latitude = Number(req.query.lat);
    const longitude = Number(req.query.lng);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new ApiError(400, "Invalid latitude");
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new ApiError(400, "Invalid longitude");
    ok(res, "Address loaded", await reverseGeocode(latitude, longitude));
});

module.exports = { search, place, reverse, geocode };
