const { body } = require("express-validator");

const couponCreateValidator = [
    body("code").trim().notEmpty().withMessage("Coupon code is required"),
    body("title").trim().notEmpty().withMessage("Coupon title is required"),
    body("discountType").isIn(["PERCENT", "FIXED"]).withMessage("Discount type must be PERCENT or FIXED"),
    body("discountValue").isFloat({ gt: 0 }).withMessage("Discount value must be greater than 0"),
    body("maxDiscountAmount").optional({ nullable: true }).isFloat({ min: 0 }).withMessage("Max discount must be 0 or greater"),
    body("minOrderAmount").optional().isFloat({ min: 0 }).withMessage("Minimum order must be 0 or greater"),
    body("usageLimit").optional().isInt({ min: 0 }).withMessage("Usage limit must be 0 or greater"),
    body("perUserLimit").optional().isInt({ min: 0 }).withMessage("Per user limit must be 0 or greater"),
    body("status").optional().isIn(["ACTIVE", "INACTIVE"]).withMessage("Status must be ACTIVE or INACTIVE"),
];

const couponUpdateValidator = [
    body("code").optional().trim().notEmpty().withMessage("Coupon code cannot be empty"),
    body("title").optional().trim().notEmpty().withMessage("Coupon title cannot be empty"),
    body("discountType").optional().isIn(["PERCENT", "FIXED"]).withMessage("Discount type must be PERCENT or FIXED"),
    body("discountValue").optional().isFloat({ gt: 0 }).withMessage("Discount value must be greater than 0"),
    body("maxDiscountAmount").optional({ nullable: true }).isFloat({ min: 0 }).withMessage("Max discount must be 0 or greater"),
    body("minOrderAmount").optional().isFloat({ min: 0 }).withMessage("Minimum order must be 0 or greater"),
    body("usageLimit").optional().isInt({ min: 0 }).withMessage("Usage limit must be 0 or greater"),
    body("perUserLimit").optional().isInt({ min: 0 }).withMessage("Per user limit must be 0 or greater"),
    body("status").optional().isIn(["ACTIVE", "INACTIVE"]).withMessage("Status must be ACTIVE or INACTIVE"),
];

module.exports = { couponCreateValidator, couponUpdateValidator };
