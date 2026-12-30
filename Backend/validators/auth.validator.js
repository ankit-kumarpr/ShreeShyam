const { body } = require("express-validator");

// ── Address sub-fields (used in admin registration only) ───────────────────────
const addressValidation = [
    body("address.street")  .notEmpty().withMessage("Street is required"),
    body("address.locality").notEmpty().withMessage("Locality is required"),
    body("address.city")    .notEmpty().withMessage("City is required"),
    body("address.state")   .notEmpty().withMessage("State is required"),
    body("address.pincode") .notEmpty().withMessage("Pincode is required"),
];

/**
 * Validation for POST /auth/admin/register
 * Full registration: name, email, phone, password + address
 */
const registerValidator = [
    body("name")
        .notEmpty().withMessage("Name is required")
        .isLength({ min: 2 }).withMessage("Name must be at least 2 characters"),
    body("email")
        .isEmail().withMessage("Provide a valid email address")
        .normalizeEmail(),
    body("phone")
        .notEmpty().withMessage("Phone number is required")
        .isMobilePhone().withMessage("Provide a valid phone number"),
    body("password")
        .isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
    ...addressValidation,
];

/**
 * Validation for POST /auth/login
 * Used by both ADMIN and EMPLOYEE — only email + password needed.
 */
const loginValidator = [
    body("email")
        .isEmail().withMessage("Provide a valid email address")
        .normalizeEmail(),
    body("password")
        .notEmpty().withMessage("Password is required"),
];

module.exports = { registerValidator, loginValidator };
