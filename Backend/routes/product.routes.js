const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate.middleware");
const { receiveProductImages, receiveVariantImages } = require("../config/productUpload");
const { productCreateValidator, productUpdateValidator } = require("../validators/product.validator");
const {
    getNextSkus, createProduct, getProducts, getProductById, updateProduct, changeProductStatus, deleteProduct,
    addProductImages, reorderProductImages, setPrimaryProductImage, deleteProductImage,
    createVariant, updateVariant, changeVariantStatus, updateVariantStock, deleteVariant,
} = require("../controllers/product.controller");

const { getPublicProducts, getPublicProductById } = require("../controllers/catalog.controller");

// Public — storefront catalog
router.get("/public", getPublicProducts);
router.get("/public/:id", getPublicProductById);

router.use(authenticate, authorize("ADMIN"));

router.post("/", receiveProductImages, productCreateValidator, validate, createProduct);
router.get("/", getProducts);
router.get("/next-sku", getNextSkus);
router.get("/:id", getProductById);
router.patch("/:id", receiveProductImages, productUpdateValidator, validate, updateProduct);
router.patch("/:id/status", changeProductStatus);
router.delete("/:id", deleteProduct);

router.post("/:id/images", receiveProductImages, addProductImages);
router.patch("/:id/images/reorder", reorderProductImages);
router.patch("/:id/images/:imageId/primary", setPrimaryProductImage);
router.delete("/:id/images/:imageId", deleteProductImage);

router.post("/:id/variants", receiveVariantImages, createVariant);
router.patch("/:id/variants/:variantId", receiveVariantImages, updateVariant);
router.patch("/:id/variants/:variantId/status", changeVariantStatus);
router.patch("/:id/variants/:variantId/stock", updateVariantStock);
router.delete("/:id/variants/:variantId", deleteVariant);

module.exports = router;
