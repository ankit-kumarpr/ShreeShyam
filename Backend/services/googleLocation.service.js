const { ApiError } = require("../utils/apiError");
const { getGoogleMapsKey } = require("./apiKey.service");

const component = (components, types) => {
    const match = (components || []).find((item) => types.some((type) => (item.types || []).includes(type)));
    return match?.longText || match?.long_name || "";
};

const parseAddress = ({ formattedAddress, components, latitude, longitude, plusCode, landmark, name }) => {
    const houseNumber = [component(components, ["street_number"]), component(components, ["premise", "subpremise"])]
        .filter(Boolean)
        .join(", ");
    const street =
        component(components, ["route"]) ||
        component(components, ["neighborhood"]) ||
        name ||
        "";
    const area =
        component(components, ["sublocality_level_1", "sublocality", "neighborhood"]) ||
        component(components, ["administrative_area_level_3"]) ||
        "";
    const city =
        component(components, ["locality"]) ||
        component(components, ["administrative_area_level_3"]) ||
        component(components, ["administrative_area_level_2"]) ||
        "";
    const state = component(components, ["administrative_area_level_1"]);
    const pincode = component(components, ["postal_code"]);

    return {
        name: name || "",
        formattedAddress: formattedAddress || "",
        houseNumber,
        street,
        area,
        city,
        state,
        pincode,
        landmark: landmark || "",
        plusCode: plusCode || "",
        latitude,
        longitude,
    };
};

const googleError = (message) => {
    throw new ApiError(502, message || "Google Maps could not complete this request", "MAPS_REQUEST_FAILED");
};

const requireKey = async () => {
    const key = await getGoogleMapsKey();
    if (!key) throw new ApiError(503, "Add the Google Maps API key in Admin → API Key", "MAPS_KEY_MISSING");
    return key;
};

const googleFetch = async (url, options = {}) => {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        const detail = body?.error?.message || body?.error_message || "";
        googleError(detail.includes("API key") ? "Google rejected the saved API key" : "Google Maps request failed");
    }
    return body;
};

const testGoogleMapsKey = async (key) => {
    if (!/^AIza[0-9A-Za-z_-]{20,}$/.test(String(key || ""))) {
        throw new ApiError(400, "Enter a valid Google Maps API key");
    }
    let geo;
    try {
        geo = await googleFetch(
            `https://maps.googleapis.com/maps/api/geocode/json?latlng=26.9124,75.7873&key=${encodeURIComponent(key)}`
        );
    } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(502, "Could not reach Google Maps");
    }
    if (geo.status !== "OK" && geo.status !== "ZERO_RESULTS") {
        throw new ApiError(400, geo.error_message || "Geocoding API rejected this key", "MAPS_KEY_INVALID");
    }

    const places = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": "suggestions.placePrediction.placeId",
        },
        body: JSON.stringify({ input: "Jaipur", includedRegionCodes: ["in"] }),
        signal: AbortSignal.timeout(8000),
    });
    const placesBody = await places.json().catch(() => ({}));
    if (!places.ok) {
        throw new ApiError(400, placesBody?.error?.message || "Places API (New) rejected this key", "MAPS_KEY_INVALID");
    }
    return { geocoding: true, places: true };
};

const searchPlaces = async (query) => {
    const key = await requireKey();
    const body = await googleFetch("https://places.googleapis.com/v1/places:autocomplete", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask":
                "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat",
        },
        body: JSON.stringify({
            input: query,
            includedRegionCodes: ["in"],
            languageCode: "en",
        }),
    });

    return (body.suggestions || [])
        .map((item) => item.placePrediction)
        .filter((item) => item?.placeId)
        .map((item) => ({
            placeId: item.placeId,
            title: item.structuredFormat?.mainText?.text || item.text?.text || "",
            subtitle: item.structuredFormat?.secondaryText?.text || "",
            description: item.text?.text || "",
        }));
};

const placeDetails = async (placeId) => {
    const key = await requireKey();
    const body = await googleFetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
        headers: {
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": "id,displayName,formattedAddress,location,addressComponents,plusCode",
        },
    });
    return parseAddress({
        formattedAddress: body.formattedAddress,
        components: body.addressComponents,
        latitude: body.location?.latitude,
        longitude: body.location?.longitude,
        plusCode: body.plusCode?.globalCode || "",
        name: body.displayName?.text || "",
    });
};

const geocodeAddress = async (address) => {
    const key = await requireKey();
    const params = new URLSearchParams({
        address,
        key,
        language: "en",
        region: "in",
    });
    const body = await googleFetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
    if (body.status === "ZERO_RESULTS") throw new ApiError(404, "Address not found on the map");
    if (body.status !== "OK") googleError(body.error_message || "Could not find this address");
    const best = body.results[0];
    return parseAddress({
        formattedAddress: best.formatted_address,
        components: best.address_components,
        latitude: best.geometry?.location?.lat,
        longitude: best.geometry?.location?.lng,
        plusCode: best.plus_code?.global_code || body.plus_code?.global_code || "",
        landmark: "",
        name: best.address_components?.[0]?.long_name || "",
    });
};

const reverseGeocode = async (latitude, longitude) => {
    const key = await requireKey();
    const params = new URLSearchParams({
        latlng: `${latitude},${longitude}`,
        key,
        language: "en",
        region: "in",
        extra_computations: "ADDRESS_DESCRIPTORS",
    });
    let body = await googleFetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
    if (body.status === "INVALID_REQUEST" || body.status === "REQUEST_DENIED") {
        params.delete("extra_computations");
        body = await googleFetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
    }
    if (body.status === "ZERO_RESULTS") {
        return parseAddress({
            formattedAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
            components: [],
            latitude,
            longitude,
            plusCode: "",
            landmark: "",
            name: "Pinned location",
        });
    }
    if (body.status !== "OK") googleError(body.error_message || "Could not read this location");

    const best = body.results[0];
    const landmark = body.address_descriptor?.landmarks?.[0]?.display_name?.text || "";
    return parseAddress({
        formattedAddress: best.formatted_address,
        components: best.address_components,
        latitude,
        longitude,
        plusCode: best.plus_code?.global_code || body.plus_code?.global_code || "",
        landmark,
        name: best.address_descriptor?.areas?.[0]?.display_name?.text || "",
    });
};

module.exports = { testGoogleMapsKey, searchPlaces, placeDetails, reverseGeocode, geocodeAddress };
