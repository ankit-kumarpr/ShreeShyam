const CustomerWishlist = require("../models/CustomerWishlist");
const { isId, loadCatalog, productIssue } = require("../utils/customerCatalog");
const { platformOf } = require("../constants/platform");

const MAX_ITEMS = 200;

const update = async (customer, change) => {
    try {
        return await CustomerWishlist.findOneAndUpdate({ customer }, change, {
            upsert: true,
            returnDocument: "after",
        }).lean();
    } catch (error) {
        if (error.code !== 11000) throw error;
        return CustomerWishlist.findOneAndUpdate({ customer }, change, { returnDocument: "after" }).lean();
    }
};

const serialize = async (wishlist, platform) => {
    const ids = wishlist?.products || [];
    const { products } = await loadCatalog(ids, [], platform);
    const productIds = [];
    const unavailable = [];
    for (const id of ids) {
        const issue = productIssue(products.get(String(id)), platform);
        if (issue) unavailable.push({ productId: String(id), ...issue });
        else productIds.push(String(id));
    }
    return { productIds, unavailable };
};

const send = async (req, res, wishlist, message, extra = {}, status = 200) =>
    res.status(status).json({ success: true, message, data: { ...(await serialize(wishlist, platformOf(req))), ...extra } });

const getWishlist = async (req, res, next) => {
    try {
        await send(req, res, await CustomerWishlist.findOne({ customer: req.customer._id }).lean(), "Wishlist loaded");
    } catch (error) { next(error); }
};

const addWishlistItem = async (req, res, next) => {
    try {
        const { productId } = req.body;
        const { products } = await loadCatalog([productId]);
        const issue = productIssue(products.get(String(productId)), platformOf(req));
        if (issue) {
            return res.status(issue.code === "PRODUCT_NOT_FOUND" ? 404 : 409).json({ success: false, ...issue });
        }
        const current = await CustomerWishlist.findOne({ customer: req.customer._id }).lean();
        if (current && current.products.length >= MAX_ITEMS && !current.products.some((id) => String(id) === productId)) {
            return res.status(409).json({ success: false, message: "Your wishlist is full", code: "WISHLIST_FULL" });
        }
        const wishlist = await update(req.customer._id, { $addToSet: { products: productId } });
        await send(req, res, wishlist, "Added to wishlist", {}, 201);
    } catch (error) { next(error); }
};

const removeWishlistItem = async (req, res, next) => {
    try {
        const wishlist = await CustomerWishlist.findOneAndUpdate(
            { customer: req.customer._id },
            { $pull: { products: req.params.productId } },
            { returnDocument: "after" }
        ).lean();
        await send(req, res, wishlist, "Removed from wishlist");
    } catch (error) { next(error); }
};

const clearWishlist = async (req, res, next) => {
    try {
        const wishlist = await CustomerWishlist.findOneAndUpdate(
            { customer: req.customer._id },
            { $set: { products: [] } },
            { returnDocument: "after" }
        ).lean();
        await send(req, res, wishlist, "Wishlist cleared");
    } catch (error) { next(error); }
};

const mergeWishlist = async (req, res, next) => {
    try {
        const incoming = [...new Set(req.body.productIds.map((id) => String(id)))];
        const valid = incoming.filter(isId);
        const { products } = await loadCatalog(valid);
        const current = await CustomerWishlist.findOne({ customer: req.customer._id }).lean();
        const existing = new Set((current?.products || []).map(String));

        const toAdd = [];
        const skipped = [];
        for (const productId of incoming) {
            const issue = productIssue(products.get(productId), platformOf(req));
            if (issue) skipped.push({ productId, ...issue });
            else if (existing.has(productId)) continue;
            else if (existing.size + toAdd.length >= MAX_ITEMS)
                skipped.push({ productId, code: "WISHLIST_FULL", message: "Your wishlist is full" });
            else toAdd.push(productId);
        }

        const wishlist = await update(req.customer._id, { $addToSet: { products: { $each: toAdd } } });
        await send(req, res, wishlist, "Wishlist merged", { summary: { added: toAdd.length, skipped } });
    } catch (error) { next(error); }
};

module.exports = { getWishlist, addWishlistItem, removeWishlistItem, clearWishlist, mergeWishlist };
