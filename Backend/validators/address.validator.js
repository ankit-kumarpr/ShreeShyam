const { body, param } = require("express-validator");
const { ADDRESS_TYPES } = require("../models/CustomerAddress");

const normalizePhone = (value) => {
    let digits = String(value).replace(/[\s\-()]/g, "");
    if (digits.startsWith("+91")) digits = digits.slice(3);
    else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    return digits;
};

const text = (field, label, max, min = 1) =>
    body(field)
        .isString().withMessage(`${label} is required`).bail()
        .trim()
        .notEmpty().withMessage(`${label} is required`).bail()
        .isLength({ min, max }).withMessage(`${label} must be ${min} to ${max} characters`);

const rules = (partial) => {
    const wrap = (rule) => (partial ? rule.optional() : rule);
    return [
        wrap(text("fullName", "Full name", 80, 2)),
        wrap(
            body("phone")
                .isString().withMessage("Phone number is required").bail()
                .customSanitizer(normalizePhone)
                .matches(/^[6-9]\d{9}$/).withMessage("Enter a valid 10-digit mobile number")
        ),
        wrap(text("houseNumber", "House / flat number", 100)),
        wrap(text("street", "Building / street", 150)),
        wrap(text("area", "Area / locality", 120)),
        wrap(text("city", "City", 80, 2)),
        wrap(text("state", "State", 80, 2)),
        wrap(
            body("pincode")
                .isString().withMessage("Pincode is required").bail()
                .trim()
                .matches(/^[1-9]\d{5}$/).withMessage("Enter a valid 6-digit PIN code")
        ),
        body("landmark").optional({ values: "null" }).isString().withMessage("Invalid landmark").bail().trim()
            .isLength({ max: 120 }).withMessage("Landmark must be at most 120 characters"),
        body("type").optional().isString().bail().toUpperCase().isIn(ADDRESS_TYPES).withMessage("Address type must be HOME, WORK or OTHER"),
        body("isDefault").optional().isBoolean({ strict: true }).withMessage("isDefault must be true or false"),
        body("latitude").optional({ values: "null" }).isFloat({ min: -90, max: 90 }).withMessage("Invalid latitude").toFloat(),
        body("longitude").optional({ values: "null" }).isFloat({ min: -180, max: 180 }).withMessage("Invalid longitude").toFloat(),
    ];
};

const addressIdValidator = [param("addressId").isMongoId().withMessage("Invalid address ID")];

module.exports = {
    addressIdValidator,
    createAddressValidator: rules(false),
    updateAddressValidator: [...addressIdValidator, ...rules(true)],
};
