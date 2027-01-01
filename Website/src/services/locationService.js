import { ENDPOINTS } from "@/constants/api";
import { locationParams } from "@/utils/catalog";
import { get } from "./api/client";

const TTL = 5 * 60 * 1000;

// Backend messages about missing map keys are meant for admins.
const friendly = (error) => {
  if (error.status >= 500) error.message = "Location search is unavailable right now. Try using your current location.";
  throw error;
};

const toLocation = (place, fallback = {}) => {
  const area = place.area || place.name || place.street || fallback.title || "";
  const city = place.city || place.state || "";
  return {
    lat: Number(fallback.lat ?? place.latitude),
    lng: Number(fallback.lng ?? place.longitude),
    area: area || city || "Current location",
    city,
    address: place.formattedAddress || fallback.address || "",
    parts: {
      houseNumber: place.houseNumber || "",
      street: place.street || place.name || "",
      area: place.area || "",
      city: place.city || "",
      state: place.state || "",
      pincode: place.pincode || "",
      landmark: place.landmark || "",
    },
  };
};

export const searchPlaces = (q) =>
  get(ENDPOINTS.locationSearch, { params: { q }, ttl: TTL }).then((r) => r.data || [], friendly);

export const getPlace = (place) =>
  get(ENDPOINTS.locationPlace(place.placeId), { ttl: TTL }).then(
    (r) => toLocation(r.data, { title: place.title, address: place.description }),
    friendly,
  );

// Coordinates are enough for stock, so a failed address lookup is not fatal.
export const getPlaceAt = (lat, lng) =>
  get(ENDPOINTS.locationReverse, { params: { lat, lng } })
    .then((r) => toLocation(r.data, { lat, lng }))
    .catch(() => toLocation({}, { lat, lng }));

export const checkServiceArea = (location) =>
  get(ENDPOINTS.serviceArea, { params: locationParams(location), ttl: TTL }).then((r) => r.data);

export const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Your browser can't share its location. Please search instead."));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (err) => reject(new Error(err.code === 1 ? "Location access is blocked. Allow it in your browser or search for your area." : "Couldn't detect your location. Please search for your area.")),
      { timeout: 10000, maximumAge: 300000 },
    );
  });
