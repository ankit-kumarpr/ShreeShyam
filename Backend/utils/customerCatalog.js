const mongoose = require("mongoose");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const { availableStock } = require("./catalogHelpers");

const isId = (value) => typeof value === "string" && mongoose.isObjectIdOrHexString(value);

const primaryImage = (images = []) => {
    const sorted = [...images].sort(
        (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || (a.sortOrder || 0) - (b.sortOrder || 0)
    );
    return sorted[0]?.url || null;
};

const loadCatalog = async (productIds, variantIds = [], platform = "app") => {
    const [products, variants] = await Promise.all([
        Product.find({ _id: { $in: productIds } })
            .populate("category", "status")
            .populate("brand", "name status")
            .lean(),
        variantIds.length ? ProductVariant.find({ _id: { $in: variantIds } }).lean() : [],
    ]);
    return {
        platform,
        products: new Map(products.map((p) => [String(p._id), p])),
        variants: new Map(variants.map((v) => [String(v._id), v])),
    };
};

const productIssue = (product, platform = "app") => {
    if (!product) return { code: "PRODUCT_NOT_FOUND", message: "This product is no longer available" };
    if (product.status !== "ACTIVE" || product.category?.status !== "ACTIVE")
        return { code: "PRODUCT_INACTIVE", message: `${product.name} is currently unavailable` };
    if (!product.visibility?.[platform])
        return { code: "PRODUCT_UNAVAILABLE", message: `${product.name} is not available ${platform === "website" ? "on the website" : "in the app"}` };
    return null;
};

const inspectLine = (catalog, productId, variantId) => {
    const product = catalog.products.get(String(productId));
    const variant = catalog.variants.get(String(variantId));
    const issue = productIssue(product, catalog.platform);
    if (issue) return { product, variant, issue, limit: 0 };
    if (!variant || String(variant.product) !== String(product._id))
        return { product, variant: null, limit: 0, issue: { code: "VARIANT_NOT_FOUND", message: `The selected pack of ${product.name} is no longer available` } };
    if (variant.status !== "ACTIVE")
        return { product, variant, limit: 0, issue: { code: "VARIANT_INACTIVE", message: `${product.name} (${variant.name}) is currently unavailable` } };
    const stock = availableStock(variant);
    if (stock <= 0)
        return { product, variant, stock, limit: 0, issue: { code: "OUT_OF_STOCK", message: `${product.name} (${variant.name}) is out of stock` } };
    const maxOrder = variant.maxOrderQty || 10;
    return { product, variant, stock, maxOrder, limit: Math.min(stock, maxOrder), issue: null };
};

const limitIssue = (line) =>
    line.stock < line.maxOrder
        ? { code: "INSUFFICIENT_STOCK", message: `Only ${line.stock} left in stock for ${line.product.name}` }
        : { code: "MAX_QUANTITY", message: `You can buy up to ${line.maxOrder} of ${line.product.name}` };

module.exports = { isId, primaryImage, loadCatalog, productIssue, inspectLine, limitIssue };
