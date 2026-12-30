const { body } = require("express-validator");

const brandValidator = [
    body("name").optional({ checkFalsy: false }).trim().notEmpty().withMessage("Brand name is required"),
    body("status").optional().isIn(["ACTIVE", "INACTIVE"]).withMessage("Status must be ACTIVE or INACTIVE"),
    body("sortOrder").optional().isInt({ min: 0 }).withMessage("Sort order must be a positive number"),
];

const brandCreateValidator = [
    body("name").trim().notEmpty().withMessage("Brand name is required"),
    body("status").optional().isIn(["ACTIVE", "INACTIVE"]).withMessage("Status must be ACTIVE or INACTIVE"),
];

module.exports = { brandValidator, brandCreateValidator };
