const Warehouse = require("../models/Warehouse");
const DeliveryZone = require("../models/DeliveryZone");
const { ApiError } = require("../utils/apiError");
const { wrapCache } = require("../utils/cache");

const pointInPolygon = (lat, lng, polygon) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
        const yi = polygon[i].lat;
        const xi = polygon[i].lng;
        const yj = polygon[j].lat;
        const xj = polygon[j].lng;
        const crosses = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || Number.EPSILON) + xi;
        if (crosses) inside = !inside;
    }
    return inside;
};

const distanceKm = (lat1, lng1, lat2, lng2) => {
    const toRad = (value) => (value * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const loadActiveFulfillment = async () =>
    wrapCache("fulfillment:active", 15000, async () => {
        const warehouses = await Warehouse.find({ status: "ACTIVE" }).lean();
        if (!warehouses.length) return { warehouses, zones: [] };
        const zones = await DeliveryZone.find({
            status: "ACTIVE",
            warehouse: { $in: warehouses.map((item) => item._id) },
        }).lean();
        return { warehouses, zones };
    });

const fulfillmentEnabled = async () => {
    const { warehouses, zones } = await loadActiveFulfillment();
    return warehouses.length > 0 && zones.length > 0;
};

const resolveWarehouse = async (lat, lng) => {
    const latitude = Number(lat);
    const longitude = Number(lng);
    const { warehouses, zones } = await loadActiveFulfillment();
    const enabled = warehouses.length > 0 && zones.length > 0;

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return { enabled, deliverable: false, reason: "LOCATION_REQUIRED" };
    }
    if (!enabled) return { enabled: false, deliverable: true, warehouse: null, zone: null };

    const warehouseMap = new Map(warehouses.map((item) => [String(item._id), item]));

    const matches = [];
    for (const zone of zones) {
        const warehouse = warehouseMap.get(String(zone.warehouse));
        if (!warehouse || !pointInPolygon(latitude, longitude, zone.polygon || [])) continue;
        matches.push({
            zone,
            warehouse,
            distanceKm: distanceKm(latitude, longitude, warehouse.latitude, warehouse.longitude),
        });
    }
    if (!matches.length) return { enabled: true, deliverable: false, reason: "OUT_OF_ZONE", warehouse: null, zone: null };

    matches.sort((a, b) => a.distanceKm - b.distanceKm || String(a.warehouse._id).localeCompare(String(b.warehouse._id)));
    const best = matches[0];
    return {
        enabled: true,
        deliverable: true,
        distanceKm: Math.round(best.distanceKm * 100) / 100,
        warehouse: { id: best.warehouse._id, name: best.warehouse.name, code: best.warehouse.code },
        zone: { id: best.zone._id, name: best.zone.name },
    };
};

const requireDelivery = async (lat, lng) => {
    const resolved = await resolveWarehouse(lat, lng);
    if (!resolved.enabled) return resolved;
    if (resolved.reason === "LOCATION_REQUIRED")
        throw new ApiError(400, "Set the exact delivery location on the address", "LOCATION_REQUIRED");
    if (!resolved.deliverable) throw new ApiError(409, "Delivery is not available in your area", "OUT_OF_ZONE");
    return resolved;
};

module.exports = { pointInPolygon, fulfillmentEnabled, resolveWarehouse, requireDelivery };
