const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const { search, place, reverse, geocode } = require("../controllers/location.controller");
const { resolveServiceArea } = require("../controllers/warehouse.controller");

router.use(
    rateLimit({
        windowMs: 60 * 1000,
        limit: 40,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message: "Too many location searches. Please wait a moment." },
    })
);

router.get("/search", search);
router.get("/geocode", geocode);
router.get("/place/:placeId", place);
router.get("/reverse", reverse);
router.get("/service-area", resolveServiceArea);

module.exports = router;
