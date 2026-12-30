const express = require("express");
const router  = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const { receiveBannerImage } = require("../config/bannerUpload");
const {
    createBanner,
    getBanners,
    getBannerById,
    getActiveBanners,
    updateBanner,
    changeBannerStatus,
    deleteBanner,
} = require("../controllers/banner.controller");

// Public — hero section (website / application)
router.get("/public", getActiveBanners);

// Admin CRUD
router.use(authenticate, authorize("ADMIN"));

router.post  ("/",           receiveBannerImage, createBanner);
router.get   ("/",           getBanners);
router.get   ("/:id",        getBannerById);
router.patch ("/:id",        receiveBannerImage, updateBanner);
router.patch ("/:id/status", changeBannerStatus);
router.delete("/:id",        deleteBanner);

module.exports = router;
