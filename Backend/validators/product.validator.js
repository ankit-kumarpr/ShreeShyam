const { body } = require("express-validator");

const gstRule = () =>
    body("gstPercent")
        .optional({ values: "falsy" })
        .isFloat({ min: 0, max: 100 })
        .withMessage("GST must be between 0 and 100");

const productCreateValidator = [
    gstRule(),
    body("name").trim().notEmpty().withMessage("Product name is required"),
    body("category").notEmpty().withMessage("Category is required"),
    body("productType").optional().isIn(["SIMPLE", "VARIABLE"]).withMessage("Product type must be SIMPLE or VARIABLE"),
    body("status").optional().isIn(["ACTIVE", "INACTIVE", "DRAFT"]).withMessage("Invalid product status"),
];

const productUpdateValidator = [
    gstRule(),
    body("name").optional().trim().notEmpty().withMessage("Product name cannot be empty"),
    body("productType").optional().isIn(["SIMPLE", "VARIABLE"]).withMessage("Product type must be SIMPLE or VARIABLE"),
    body("status").optional().isIn(["ACTIVE", "INACTIVE", "DRAFT"]).withMessage("Invalid product status"),
];

const variantValidator = [
    body("name").optional().trim().notEmpty().withMessage("Variant name is required"),
    body("sku").optional().trim().notEmpty().withMessage("SKU is required"),
    body("mrp").optional().isFloat({ min: 0 }).withMessage("MRP must be 0 or greater"),
    body("sellingPrice").optional().isFloat({ min: 0 }).withMessage("Selling price must be 0 or greater"),
    body("stock").optional().isFloat({ min: 0 }).withMessage("Stock must be 0 or greater"),
];

module.exports = { productCreateValidator, productUpdateValidator, variantValidator };
