const { body, param } = require("express-validator");

const normalizeEmail = (value) => String(value).trim().toLowerCase();

const normalizePhone = (value) => {
    let digits = String(value).replace(/[\s\-()]/g, "");
    if (digits.startsWith("+91")) digits = digits.slice(3);
    else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    return digits;
};

const nameRule = () =>
    body("name")
        .isString().withMessage("Full name is required").bail()
        .trim()
        .notEmpty().withMessage("Full name is required").bail()
        .isLength({ min: 2, max: 80 }).withMessage("Full name must be 2 to 80 characters");

const phoneRule = () =>
    body("phone")
        .isString().withMessage("Phone number is required").bail()
        .notEmpty().withMessage("Phone number is required").bail()
        .customSanitizer(normalizePhone)
        .matches(/^[6-9]\d{9}$/).withMessage("Enter a valid 10-digit mobile number");

const emailRule = () =>
    body("email")
        .isString().withMessage("Email address is required").bail()
        .notEmpty().withMessage("Email address is required").bail()
        .customSanitizer(normalizeEmail)
        .isEmail().withMessage("Enter a valid email address").bail()
        .isLength({ max: 254 }).withMessage("Email address is too long");

const registerCustomerValidator = [nameRule(), phoneRule(), emailRule()];

const updateProfileValidator = [
    nameRule().optional(),
    phoneRule().optional(),
];

const setPasswordValidator = [
    body("setupToken").isString().withMessage("Setup token is required").bail().isLength({ min: 32, max: 128 }).withMessage("Invalid setup token"),
    body("password")
        .isString().withMessage("Password is required").bail()
        .notEmpty().withMessage("Password is required").bail()
        .isLength({ min: 8, max: 72 }).withMessage("Password must be 8 to 72 characters").bail()
        .matches(/[A-Za-z]/).withMessage("Password must include at least one letter").bail()
        .matches(/\d/).withMessage("Password must include at least one number"),
    body("confirmPassword")
        .isString().withMessage("Confirm password is required").bail()
        .custom((value, { req }) => value === req.body.password).withMessage("Passwords do not match"),
];

const loginCustomerValidator = [
    emailRule(),
    body("password")
        .isString().withMessage("Password is required").bail()
        .notEmpty().withMessage("Password is required").bail()
        .isLength({ max: 128 }).withMessage("Invalid email or password"),
];

const refreshValidator = [
    body("refreshToken").isString().withMessage("Refresh token is required").bail().notEmpty().withMessage("Refresh token is required"),
];

const quantityRule = (field = "quantity") =>
    body(field)
        .custom((value) => Number.isInteger(value) && value >= 1 && value <= 1000)
        .withMessage("Quantity must be a whole number of at least 1");

const addCartItemValidator = [
    body("productId").isMongoId().withMessage("Invalid product"),
    body("variantId").isMongoId().withMessage("Invalid variant"),
    quantityRule().optional({ values: "undefined" }),
];

const cartItemIdValidator = [param("itemId").isMongoId().withMessage("Invalid cart item")];
const updateCartItemValidator = [...cartItemIdValidator, quantityRule()];

const mergeCartValidator = [
    body("items").isArray({ max: 100 }).withMessage("Items must be a list of up to 100"),
    body("mergeId").optional().isString().isLength({ min: 8, max: 64 }).withMessage("Invalid merge id"),
];

const addWishlistValidator = [body("productId").isMongoId().withMessage("Invalid product")];
const wishlistProductValidator = [param("productId").isMongoId().withMessage("Invalid product")];
const mergeWishlistValidator = [
    body("productIds").isArray({ max: 200 }).withMessage("Product ids must be a list of up to 200"),
];

module.exports = {
    registerCustomerValidator,
    updateProfileValidator,
    setPasswordValidator,
    loginCustomerValidator,
    refreshValidator,
    addCartItemValidator,
    cartItemIdValidator,
    updateCartItemValidator,
    mergeCartValidator,
    addWishlistValidator,
    wishlistProductValidator,
    mergeWishlistValidator,
};
