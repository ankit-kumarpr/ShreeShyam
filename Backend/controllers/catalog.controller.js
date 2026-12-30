const Category = require("../models/Category");
const SubCategory = require("../models/SubCategory");
const Brand = require("../models/Brand");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const Banner = require("../models/Banner");
const { esc, parsePagination, isObjectId, availableStock } = require("../utils/catalogHelpers");
const { overlayWarehouseStock, migrateLegacyStock } = require("../services/stock.service");
const { resolveWarehouse } = require("../services/fulfillment.service");
const { wrapCache } = require("../utils/cache");

const CATALOG_TTL_MS = Number(process.env.CATALOG_CACHE_TTL_MS) || 10000;

const cacheKey = (prefix, query) => {
    const lat = Number(query.lat);
    const lng = Number(query.lng);
    return [
        prefix,
        query.platform || "app",
        query.category || "",
        query.subCategory || "",
        query.brand || "",
        query.search || "",
        query.tag || "",
        query.featured || "",
        query.page || "1",
        query.limit || "",
        query.sort || "",
        query.minPrice || "",
        query.maxPrice || "",
        query.minDiscount || "",
        query.inStockOnly || "",
        query.brands || "",
        query.categories || "",
        query.ids || "",
        Number.isFinite(lat) ? lat.toFixed(3) : "",
        Number.isFinite(lng) ? lng.toFixed(3) : "",
        query.id || "",
    ].join("|");
};

const listParam = (value) =>
    String(value || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

const productPrice = (product) => {
    const prices = (product.variants || []).map((variant) => Number(variant.sellingPrice) || 0);
    return prices.length ? Math.min(...prices) : 0;
};

const variantDiscount = (variant) => {
    const stored = Number(variant.discountPercent) || 0;
    if (stored > 0) return stored;
    const mrp = Number(variant.mrp) || 0;
    const price = Number(variant.sellingPrice) || 0;
    return mrp > price ? Math.round(((mrp - price) / mrp) * 10000) / 100 : 0;
};

const productDiscount = (product) =>
    Math.max(0, ...(product.variants || []).map(variantDiscount));

const productInStock = (product) => (product.variants || []).some((variant) => Number(variant.stock) > 0);

const applyCatalogView = (products, query) => {
    let result = [...products];
    const minPrice = query.minPrice !== undefined && query.minPrice !== "" ? Number(query.minPrice) : null;
    const maxPrice = query.maxPrice !== undefined && query.maxPrice !== "" ? Number(query.maxPrice) : null;
    const minDiscount = query.minDiscount !== undefined && query.minDiscount !== "" ? Number(query.minDiscount) : null;
    if (Number.isFinite(minPrice)) result = result.filter((item) => productPrice(item) >= minPrice);
    if (Number.isFinite(maxPrice)) result = result.filter((item) => productPrice(item) <= maxPrice);
    if (Number.isFinite(minDiscount) && minDiscount > 0) result = result.filter((item) => productDiscount(item) >= minDiscount);
    if (String(query.inStockOnly) === "1" || String(query.inStockOnly) === "true") {
        result = result.filter(productInStock);
    }
    switch (query.sort) {
        case "priceLow":
            result.sort((a, b) => productPrice(a) - productPrice(b));
            break;
        case "priceHigh":
            result.sort((a, b) => productPrice(b) - productPrice(a));
            break;
        case "discount":
            result.sort((a, b) => productDiscount(b) - productDiscount(a));
            break;
        default:
            break;
    }
    return result;
};

const needsCatalogView = (query) =>
    Boolean(
        query.sort && query.sort !== "recommended" ||
            query.minPrice ||
            query.maxPrice ||
            query.minDiscount ||
            query.inStockOnly
    );

const PLATFORMS = ["app", "website"];

const resolvePlatform = (value) => (PLATFORMS.includes(value) ? value : "app");

const visibleProductFilter = (platform, categoryIds) => ({
    status: "ACTIVE",
    [`visibility.${platform}`]: true,
    category: { $in: categoryIds },
});

const sortedImages = (images = []) =>
    [...images]
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || (a.sortOrder || 0) - (b.sortOrder || 0))
        .map((img) => img.url)
        .filter(Boolean);

const toPublicVariant = (variant) => ({
    _id: variant._id,
    name: variant.name,
    quantity: variant.quantity,
    unit: variant.unit,
    sku: variant.sku,
    mrp: variant.mrp,
    sellingPrice: variant.sellingPrice,
    discountPercent: variant.discountPercent || 0,
    stock: availableStock(variant),
    maxOrderQty: variant.maxOrderQty || 10,
    images: sortedImages(variant.images),
    attributes: variant.attributes || [],
});

const toPublicProduct = (product, variants) => {
    const images = sortedImages(product.images);
    const sub = product.subCategory?.status === "ACTIVE" ? product.subCategory : null;
    const brand = product.brand?.status === "ACTIVE" ? product.brand : null;
    return {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription || "",
        description: product.description || "",
        productType: product.productType,
        category: product.category ? { _id: product.category._id, name: product.category.name } : null,
        subCategory: sub ? { _id: sub._id, name: sub.name } : null,
        brand: brand ? { _id: brand._id, name: brand.name, logo: brand.logo || null } : null,
        image: images[0] || null,
        images,
        tags: product.tags || [],
        attributes: product.attributes || [],
        gstPercent: product.gstPercent || 0,
        isFeatured: Boolean(product.isFeatured),
        variants: variants.map(toPublicVariant),
    };
};

const populate = (query) =>
    query
        .populate("category", "name")
        .populate("subCategory", "name status")
        .populate("brand", "name logo status");

const withVariants = async (products, query = {}) => {
    if (!products.length) {
        return { data: [], fulfillment: await resolveWarehouse(query.lat, query.lng) };
    }
    await migrateLegacyStock();
    const variants = await ProductVariant.find({
        product: { $in: products.map((p) => p._id) },
        status: "ACTIVE",
    }).sort({ sortOrder: 1, createdAt: 1 }).lean();
    const fulfillment = await overlayWarehouseStock(variants, { lat: query.lat, lng: query.lng });

    const grouped = new Map();
    for (const variant of variants) {
        const key = String(variant.product);
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(variant);
    }
    return {
        data: products
            .filter((product) => grouped.has(String(product._id)))
            .map((product) => toPublicProduct(product, grouped.get(String(product._id)))),
        fulfillment,
    };
};

const getPublicCategories = async (req, res, next) => {
    try {
        const platform = resolvePlatform(req.query.platform);
        const payload = await wrapCache(`categories|${platform}`, CATALOG_TTL_MS, async () => {
        const categories = await Category.find({ status: "ACTIVE" })
            .sort({ sortOrder: 1, name: 1 })
            .select("name slug image description sortOrder")
            .lean();
        const ids = categories.map((c) => c._id);

        const [subCategories, counts, banners] = await Promise.all([
            SubCategory.find({ category: { $in: ids }, status: "ACTIVE" })
                .sort({ sortOrder: 1, name: 1 })
                .select("name slug image description category")
                .lean(),
            Product.aggregate([
                { $match: visibleProductFilter(platform, ids) },
                { $group: { _id: "$category", count: { $sum: 1 } } },
            ]),
            Banner.find({ type: "CATEGORY", status: "ACTIVE", categories: { $in: ids } })
                .sort({ sortOrder: 1, createdAt: -1 })
                .select("image sortOrder categories")
                .lean(),
        ]);

        const countMap = new Map(counts.map((row) => [String(row._id), row.count]));
        const data = categories.map((category) => ({
            ...category,
            productCount: countMap.get(String(category._id)) || 0,
            subCategories: subCategories.filter((sub) => String(sub.category) === String(category._id)),
            banners: banners
                .filter((banner) => banner.categories.some((id) => String(id) === String(category._id)))
                .map(({ _id, image, sortOrder }) => ({ _id, image, sortOrder })),
        }));

        return { success: true, data };
        });
        res.set("Cache-Control", "public, max-age=10");
        res.json(payload);
    } catch (error) { next(error); }
};

const getPublicProducts = async (req, res, next) => {
    try {
        const query = { ...req.query };
        const payload = await wrapCache(cacheKey("products", query), CATALOG_TTL_MS, async () => {
        const { category, subCategory, brand, search, tag, featured, page = 1, limit = 50 } = query;
        const platform = resolvePlatform(req.query.platform);
        const { pageNum, limitNum } = parsePagination(page, limit);

        const activeCategories = await wrapCache("categories:active-ids", 15000, () =>
            Category.find({ status: "ACTIVE" }).distinct("_id")
        );
        const filter = visibleProductFilter(platform, activeCategories);

        if (category) {
            if (!isObjectId(category) || !activeCategories.some((id) => String(id) === String(category)))
                return { success: true, data: [], pagination: { total: 0, page: pageNum, pages: 1, limit: limitNum } };
            filter.category = category;
        }
        const categoryIds = listParam(query.categories).filter(isObjectId);
        if (categoryIds.length) {
            filter.category = { $in: categoryIds.filter((id) => activeCategories.some((active) => String(active) === String(id))) };
        }
        if (subCategory && isObjectId(subCategory)) filter.subCategory = subCategory;
        if (brand) {
            if (isObjectId(brand)) filter.brand = brand;
            else {
                const named = await Brand.findOne({ name: new RegExp(`^${esc(String(brand).trim())}$`, "i"), status: "ACTIVE" }).select("_id").lean();
                if (!named) return { success: true, data: [], pagination: { total: 0, page: pageNum, pages: 1, limit: limitNum } };
                filter.brand = named._id;
            }
        }
        const brandValues = listParam(query.brands);
        if (brandValues.length) {
            const brandIds = brandValues.filter(isObjectId);
            const brandNames = brandValues.filter((value) => !isObjectId(value));
            if (brandNames.length) {
                const named = await Brand.find({
                    status: "ACTIVE",
                    name: { $in: brandNames.map((name) => new RegExp(`^${esc(name)}$`, "i")) },
                }).distinct("_id");
                brandIds.push(...named.map(String));
            }
            if (!brandIds.length) return { success: true, data: [], pagination: { total: 0, page: pageNum, pages: 1, limit: limitNum } };
            filter.brand = { $in: brandIds };
        }
        const ids = listParam(query.ids).filter(isObjectId);
        if (ids.length) filter._id = { $in: ids };
        if (tag === "deal") {
            query.minDiscount = query.minDiscount || "1";
        } else if (tag === "featured") {
            filter.isFeatured = true;
        } else if (tag) {
            filter.tags = String(tag);
        }
        if (featured === "true") filter.isFeatured = true;

        if (search) {
            const regex = { $regex: esc(String(search).trim()), $options: "i" };
            const [matchedBrandIds, matchedCategoryIds] = await Promise.all([
                Brand.find({ name: regex, status: "ACTIVE" }).distinct("_id"),
                Category.find({ name: regex, status: "ACTIVE" }).distinct("_id"),
            ]);
            filter.$or = [
                { name: regex },
                { tags: regex },
                { shortDescription: regex },
                { brand: { $in: matchedBrandIds } },
                { category: { $in: matchedCategoryIds } },
            ];
        }

        if (needsCatalogView(query)) {
            const products = await populate(Product.find(filter).sort({ sortOrder: 1, createdAt: -1, _id: 1 })).lean();
            const listed = await withVariants(products, query);
            const viewed = applyCatalogView(listed.data, query);
            const total = viewed.length;
            const data = viewed.slice((pageNum - 1) * limitNum, pageNum * limitNum);
            return {
                success: true,
                data,
                fulfillment: listed.fulfillment,
                pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
            };
        }

        const [total, products] = await Promise.all([
            Product.countDocuments(filter),
            populate(
                Product.find(filter)
                    .sort({ sortOrder: 1, createdAt: -1, _id: 1 })
                    .skip((pageNum - 1) * limitNum)
                    .limit(limitNum)
            ).lean(),
        ]);

        const { data, fulfillment } = await withVariants(products, query);
        return {
            success: true,
            data,
            fulfillment,
            pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
        };
        });
        res.set("Cache-Control", "public, max-age=10");
        res.json(payload);
    } catch (error) { next(error); }
};

const getPublicProductById = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!isObjectId(id)) return res.status(400).json({ success: false, message: "Invalid ID" });

        const platform = resolvePlatform(req.query.platform);
        const payload = await wrapCache(cacheKey("product", { ...req.query, id }), CATALOG_TTL_MS, async () => {
            const activeCategories = await wrapCache("categories:active-ids", 15000, () =>
                Category.find({ status: "ACTIVE" }).distinct("_id")
            );
            const product = await populate(
                Product.findOne({ _id: id, ...visibleProductFilter(platform, activeCategories) })
            ).lean();

            const listed = product ? await withVariants([product], req.query) : { data: [], fulfillment: await resolveWarehouse(req.query.lat, req.query.lng) };
            const data = listed.data[0];
            if (!data) return null;
            return { success: true, data, fulfillment: listed.fulfillment };
        });
        if (!payload) return res.status(404).json({ success: false, message: "Product not found" });

        res.set("Cache-Control", "public, max-age=10");
        res.json(payload);
    } catch (error) { next(error); }
};

module.exports = { getPublicCategories, getPublicProducts, getPublicProductById };
