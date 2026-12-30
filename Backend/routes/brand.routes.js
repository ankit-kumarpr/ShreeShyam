const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate.middleware");
const { receiveBrandLogo } = require("../config/brandUpload");
const { brandCreateValidator, brandValidator } = require("../validators/brand.validator");
const {
    createBrand, getBrands, getBrandById, updateBrand, changeBrandStatus, deleteBrand,
} = require("../controllers/brand.controller");

router.use(authenticate, authorize("ADMIN"));

router.post("/", receiveBrandLogo, brandCreateValidator, validate, createBrand);
router.get("/", getBrands);
router.get("/:id", getBrandById);
router.patch("/:id", receiveBrandLogo, brandValidator, validate, updateBrand);
router.patch("/:id/status", changeBrandStatus);
router.delete("/:id", deleteBrand);

module.exports = router;
