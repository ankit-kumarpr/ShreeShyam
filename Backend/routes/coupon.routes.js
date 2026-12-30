const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate.middleware");
const { couponCreateValidator, couponUpdateValidator } = require("../validators/coupon.validator");
const {
    createCoupon, getCoupons, getCouponById, updateCoupon, changeCouponStatus, deleteCoupon,
} = require("../controllers/coupon.controller");

router.get("/available", require("../controllers/customerCoupon.controller").publicCoupons);

router.use(authenticate, authorize("ADMIN"));

router.post("/", couponCreateValidator, validate, createCoupon);
router.get("/", getCoupons);
router.get("/:id", getCouponById);
router.patch("/:id", couponUpdateValidator, validate, updateCoupon);
router.patch("/:id/status", changeCouponStatus);
router.delete("/:id", deleteCoupon);

module.exports = router;
