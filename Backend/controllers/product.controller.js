const Category = require("../models/Category");
const SubCategory = require("../models/SubCategory");
const Brand = require("../models/Brand");
const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const Counter = require("../models/Counter");
const {
    esc, parsePagination, parseJSON, parseBool, isObjectId, uniqueSlug,
    filesToImages, normalizeImages, deleteCloudinaryImages, availableStock,
} = require("../utils/catalogHelpers");

const PRODUCT_STATUSES = ["ACTIVE", "INACTIVE", "DRAFT"];
const PRODUCT_TYPES = ["SIMPLE", "VARIABLE"];
const UNITS = ["G", "KG", "ML", "L", "PCS", "PACK"];
const SKU_PREFIX = "SSTPRO";
const SKU_PATTERN = /^SSTPRO-(\d+)$/i;

const formatSku = (n) => `${SKU_PREFIX}-${String(n).padStart(4, "0")}`;

const SKU_COUNTER_ID = "sku:SSTPRO";

const getMaxSkuNumber = async () => {
    const rows = await ProductVariant.find({ sku: { $regex: /^SSTPRO-\d+$/i } }).select("sku").lean();
    return rows.reduce((max, row) => {
        const match = String(row.sku || "").match(SKU_PATTERN);
        const num = match ? parseInt(match[1], 10) : 0;
        return Number.isFinite(num) ? Math.max(max, num) : max;
    }, 0);
};

const currentSkuSeq = async () => {
    const [maxExisting, counter] = await Promise.all([
        getMaxSkuNumber(),
        Counter.findById(SKU_COUNTER_ID).lean(),
    ]);
    return Math.max(maxExisting, counter?.seq || 0);
};

const peekSkus = async (count) => {
    const start = (await currentSkuSeq()) + 1;
    return Array.from({ length: count }, (_, i) => formatSku(start + i));
};

const allocateSkus = async (count) => {
    const current = await currentSkuSeq();
    await Counter.updateOne(
        { _id: SKU_COUNTER_ID },
        { $max: { seq: current } },
        { upsert: true }
    );
    const counter = await Counter.findOneAndUpdate(
        { _id: SKU_COUNTER_ID },
        { $inc: { seq: count } },
        { returnDocument: "after" }
    );
    const end = counter.seq;
    const start = end - count + 1;
    return Array.from({ length: count }, (_, i) => formatSku(start + i));
};

const assignAutoSkus = async (variants, { force = false } = {}) => {
    const targets = variants.filter((variant) => force || !variant.sku);
    if (!targets.length) return variants;
    const skus = await allocateSkus(targets.length);
    targets.forEach((variant, index) => { variant.sku = skus[index]; });
    return variants;
};

const populateProduct = (query) =>
    query
        .populate("category", "name slug")
        .populate("subCategory", "name slug category")
        .populate("brand", "name slug logo");

const parseTags = (value) => {
    const raw = parseJSON(value, value);
    if (Array.isArray(raw)) return raw.map((t) => String(t).trim()).filter(Boolean);
    if (typeof raw === "string") return raw.split(",").map((t) => t.trim()).filter(Boolean);
    return [];
};

const parseAttributes = (value) => {
    const raw = parseJSON(value, []);
    if (!Array.isArray(raw)) return [];
    return raw
        .map((item) => ({ name: String(item?.name || "").trim(), value: String(item?.value || "").trim() }))
        .filter((item) => item.name && item.value);
};

const validateCatalogRefs = async ({ category, subCategory, brand }) => {
    if (!isObjectId(category)) return "Valid category is required";
    const cat = await Category.findById(category);
    if (!cat) return "Category not found";

    if (subCategory) {
        if (!isObjectId(subCategory)) return "Invalid subcategory";
        const sub = await SubCategory.findById(subCategory);
        if (!sub) return "Subcategory not found";
        if (String(sub.category) !== String(category)) return "Subcategory does not belong to the selected category";
    }

    if (brand) {
        if (!isObjectId(brand)) return "Invalid brand";
        const br = await Brand.findById(brand);
        if (!br) return "Brand not found";
    }
    return null;
};

const normalizeVariantInput = (raw, index) => {
    const sku = String(raw.sku || "").trim().toUpperCase();
    const name = String(raw.name || "").trim();
    const unit = String(raw.unit || "PCS").trim().toUpperCase();
    const quantity = Number(raw.quantity);
    const mrp = Number(raw.mrp);
    const sellingPrice = Number(raw.sellingPrice);
    const stock = Number(raw.stock ?? 0);
    const reservedStock = Number(raw.reservedStock ?? 0);
    const lowStockThreshold = Number(raw.lowStockThreshold ?? 5);
    const maxOrderQty = Number(raw.maxOrderQty ?? 10);

    if (!name) throw Object.assign(new Error(`Variant ${index + 1}: name is required`), { status: 400 });
    if (!Number.isFinite(quantity) || quantity < 0) throw Object.assign(new Error(`Variant ${index + 1}: quantity is invalid`), { status: 400 });
    if (!UNITS.includes(unit)) throw Object.assign(new Error(`Variant ${index + 1}: unit must be ${UNITS.join(", ")}`), { status: 400 });
    if (!Number.isFinite(mrp) || mrp < 0) throw Object.assign(new Error(`Variant ${index + 1}: MRP is invalid`), { status: 400 });
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) throw Object.assign(new Error(`Variant ${index + 1}: selling price is invalid`), { status: 400 });
    if (sellingPrice > mrp) throw Object.assign(new Error(`Variant ${index + 1}: selling price cannot exceed MRP`), { status: 400 });
    if (!Number.isFinite(stock) || stock < 0) throw Object.assign(new Error(`Variant ${index + 1}: stock is invalid`), { status: 400 });
    if (reservedStock < 0 || reservedStock > stock) throw Object.assign(new Error(`Variant ${index + 1}: reserved stock is invalid`), { status: 400 });

    return {
        _id: raw._id,
        name,
        quantity,
        unit,
        sku,
        barcode: raw.barcode ? String(raw.barcode).trim() : undefined,
        mrp,
        sellingPrice,
        stock,
        reservedStock,
        lowStockThreshold: Number.isFinite(lowStockThreshold) ? lowStockThreshold : 5,
        maxOrderQty: Number.isFinite(maxOrderQty) && maxOrderQty >= 1 ? maxOrderQty : 10,
        attributes: parseAttributes(raw.attributes),
        status: raw.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        sortOrder: Number.isFinite(Number(raw.sortOrder)) ? Number(raw.sortOrder) : index,
        keepImages: Array.isArray(raw.images) ? raw.images : undefined,
        originalStock: raw.originalStock !== undefined && raw.originalStock !== null && Number.isFinite(Number(raw.originalStock)) ? Number(raw.originalStock) : undefined,
    };
};

const assertVariantCounts = (productType, variants) => {
    if (!variants.length) throw Object.assign(new Error("At least one variant is required"), { status: 400 });
    if (productType === "SIMPLE" && variants.length !== 1)
        throw Object.assign(new Error("Simple products must have exactly one variant"), { status: 400 });
    const skus = variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length)
        throw Object.assign(new Error("Variant SKUs must be unique"), { status: 400 });
    const barcodes = variants.map((v) => v.barcode).filter(Boolean);
    if (new Set(barcodes).size !== barcodes.length)
        throw Object.assign(new Error("Variant barcodes must be unique"), { status: 400 });
};

const ensureSkuAvailable = async (sku, excludeId = null) => {
    const filter = { sku };
    if (excludeId) filter._id = { $ne: excludeId };
    const exists = await ProductVariant.exists(filter);
    if (exists) throw Object.assign(new Error(`SKU already exists: ${sku}`), { status: 409 });
};

const summarizeProduct = (product, variants) => {
    const active = variants.filter((v) => v.status === "ACTIVE");
    const prices = (active.length ? active : variants).map((v) => v.sellingPrice);
    const stocks = variants.map((v) => availableStock(v));
    const primary = (product.images || []).find((img) => img.isPrimary) || product.images?.[0] || null;
    return {
        ...product,
        primaryImage: primary?.url || null,
        variantCount: variants.length,
        minPrice: prices.length ? Math.min(...prices) : 0,
        maxPrice: prices.length ? Math.max(...prices) : 0,
        totalStock: stocks.reduce((sum, n) => sum + n, 0),
        variants,
    };
};

const getNextSkus = async (req, res, next) => {
    try {
        const count = Math.min(Math.max(parseInt(req.query.count, 10) || 1, 1), 50);
        const skus = await peekSkus(count);
        res.json({ success: true, data: { prefix: SKU_PREFIX, skus, next: skus[0] } });
    } catch (error) { next(error); }
};

const createProduct = async (req, res, next) => {
    try {
        const {
            name, shortDescription, description, category, subCategory, brand,
            productType, status, seoTitle, seoDescription, sortOrder,
        } = req.body;

        if (!name?.trim()) return res.status(400).json({ success: false, message: "Product name is required" });
        const type = PRODUCT_TYPES.includes(productType) ? productType : "SIMPLE";
        const refError = await validateCatalogRefs({ category, subCategory, brand });
        if (refError) return res.status(400).json({ success: false, message: refError });

        const variants = parseJSON(req.body.variants, []).map(normalizeVariantInput);
        await assignAutoSkus(variants, { force: true });
        assertVariantCounts(type, variants);
        for (const variant of variants) await ensureSkuAvailable(variant.sku);

        const images = normalizeImages(filesToImages(req.files || []));
        if (!images.length) return res.status(400).json({ success: false, message: "At least one product image is required" });
        if (images.length > 10) return res.status(400).json({ success: false, message: "Maximum 10 images allowed" });

        const product = await Product.create({
            name: name.trim(),
            slug: await uniqueSlug(Product, name),
            shortDescription: shortDescription?.trim() || "",
            description: description?.trim() || "",
            category,
            subCategory: subCategory || null,
            brand: brand || null,
            productType: type,
            images,
            tags: parseTags(req.body.tags),
            attributes: parseAttributes(req.body.attributes),
            gstPercent: Number(req.body.gstPercent) || 0,
            isFeatured: parseBool(req.body.isFeatured, false),
            status: PRODUCT_STATUSES.includes(status) ? status : "DRAFT",
            visibility: {
                website: parseBool(req.body.visibilityWebsite ?? req.body["visibility.website"], true),
                app: parseBool(req.body.visibilityApp ?? req.body["visibility.app"], true),
            },
            seoTitle: seoTitle?.trim() || "",
            seoDescription: seoDescription?.trim() || "",
            sortOrder: parseInt(sortOrder, 10) || 0,
            createdBy: req.user._id,
        });

        try {
            await ProductVariant.insertMany(variants.map((variant) => {
                const { _id, keepImages, ...rest } = variant;
                return { ...rest, product: product._id, images: [] };
            }));
        } catch (variantError) {
            await ProductVariant.deleteMany({ product: product._id });
            await Product.findByIdAndDelete(product._id);
            await deleteCloudinaryImages(images);
            throw variantError;
        }

                const savedVariants = await ProductVariant.find({ product: product._id }).sort({ sortOrder: 1 }).lean();
        await require("../services/stock.service").seedVariantStock(savedVariants);
        const populated = await populateProduct(Product.findById(product._id)).lean();

        res.status(201).json({ success: true, message: "Product created", data: summarizeProduct(populated, savedVariants) });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Duplicate product slug, SKU, or barcode" });
        next(error);
    }
};

const getProducts = async (req, res, next) => {
    try {
        const {
            search, status, category, subCategory, brand, productType,
            visibility, featured, page = 1, limit = 10,
        } = req.query;
        const { pageNum, limitNum } = parsePagination(page, limit);
        const filter = {};

        if (status && PRODUCT_STATUSES.includes(status)) filter.status = status;
        if (category && isObjectId(category)) filter.category = category;
        if (subCategory && isObjectId(subCategory)) filter.subCategory = subCategory;
        if (brand && isObjectId(brand)) filter.brand = brand;
        if (productType && PRODUCT_TYPES.includes(productType)) filter.productType = productType;
        if (featured === "true") filter.isFeatured = true;
        if (featured === "false") filter.isFeatured = false;
        if (visibility === "website") filter["visibility.website"] = true;
        if (visibility === "app") filter["visibility.app"] = true;
        if (visibility === "none") {
            filter["visibility.website"] = false;
            filter["visibility.app"] = false;
        }

        if (search) {
            const regex = { $regex: esc(search), $options: "i" };
            const skuMatches = await ProductVariant.find({ sku: regex }).distinct("product");
            filter.$or = [{ name: regex }, { slug: regex }, { tags: regex }, { _id: { $in: skuMatches } }];
        }

        const [total, products] = await Promise.all([
            Product.countDocuments(filter),
            populateProduct(
                Product.find(filter).sort({ sortOrder: 1, createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum)
            ).lean(),
        ]);

        const ids = products.map((p) => p._id);
        const variants = await ProductVariant.find({ product: { $in: ids } }).sort({ sortOrder: 1 }).lean();
        const grouped = variants.reduce((acc, variant) => {
            const key = String(variant.product);
            acc[key] = acc[key] || [];
            acc[key].push(variant);
            return acc;
        }, {});

        const data = products.map((product) => summarizeProduct(product, grouped[String(product._id)] || []));
        res.json({ success: true, data, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } });
    } catch (error) { next(error); }
};

const getProductById = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await populateProduct(Product.findById(req.params.id)).lean();
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const variants = await ProductVariant.find({ product: product._id }).sort({ sortOrder: 1 }).lean();
        res.json({ success: true, data: summarizeProduct(product, variants) });
    } catch (error) { next(error); }
};

const updateProduct = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const nextCategory = req.body.category || product.category;
        const nextSub = req.body.subCategory !== undefined ? req.body.subCategory : product.subCategory;
        const nextBrand = req.body.brand !== undefined ? req.body.brand : product.brand;
        const refError = await validateCatalogRefs({
            category: nextCategory,
            subCategory: nextSub || null,
            brand: nextBrand || null,
        });
        if (refError) return res.status(400).json({ success: false, message: refError });

        if (req.body.name !== undefined) {
            if (!req.body.name.trim()) return res.status(400).json({ success: false, message: "Product name cannot be empty" });
            product.name = req.body.name.trim();
            product.slug = await uniqueSlug(Product, req.body.name, product._id);
        }
        if (req.body.shortDescription !== undefined) product.shortDescription = req.body.shortDescription.trim();
        if (req.body.description !== undefined) product.description = req.body.description.trim();
        if (req.body.category) product.category = req.body.category;
        if (req.body.subCategory !== undefined) product.subCategory = req.body.subCategory || null;
        if (req.body.brand !== undefined) product.brand = req.body.brand || null;
        if (req.body.productType && PRODUCT_TYPES.includes(req.body.productType)) product.productType = req.body.productType;
        if (req.body.tags !== undefined) product.tags = parseTags(req.body.tags);
        if (req.body.attributes !== undefined) product.attributes = parseAttributes(req.body.attributes);
        if (req.body.gstPercent !== undefined) product.gstPercent = Number(req.body.gstPercent) || 0;
        if (req.body.isFeatured !== undefined) product.isFeatured = parseBool(req.body.isFeatured, false);
        if (req.body.status && PRODUCT_STATUSES.includes(req.body.status)) product.status = req.body.status;
        if (req.body.seoTitle !== undefined) product.seoTitle = req.body.seoTitle.trim();
        if (req.body.seoDescription !== undefined) product.seoDescription = req.body.seoDescription.trim();
        if (req.body.sortOrder !== undefined) product.sortOrder = parseInt(req.body.sortOrder, 10) || 0;
        if (req.body.visibilityWebsite !== undefined || req.body["visibility.website"] !== undefined)
            product.visibility.website = parseBool(req.body.visibilityWebsite ?? req.body["visibility.website"], product.visibility.website);
        if (req.body.visibilityApp !== undefined || req.body["visibility.app"] !== undefined)
            product.visibility.app = parseBool(req.body.visibilityApp ?? req.body["visibility.app"], product.visibility.app);

        const keepImages = parseJSON(req.body.keepImages, null);
        let nextImages = Array.isArray(keepImages) ? keepImages : product.images;
        const removed = product.images.filter((img) => !nextImages.some((keep) => String(keep._id || keep.publicId) === String(img._id) || keep.publicId === img.publicId));
        await deleteCloudinaryImages(removed);

        const uploaded = filesToImages(req.files || [], nextImages.length);
        nextImages = normalizeImages([...nextImages, ...uploaded]);
        if (!nextImages.length) return res.status(400).json({ success: false, message: "At least one product image is required" });
        if (nextImages.length > 10) return res.status(400).json({ success: false, message: "Maximum 10 images allowed" });
        product.images = nextImages;

        if (req.body.variants !== undefined) {
            const incoming = parseJSON(req.body.variants, []).map(normalizeVariantInput);
            const existing = await ProductVariant.find({ product: product._id });
            for (const variant of incoming) {
                const current = variant._id && isObjectId(variant._id)
                    ? existing.find((item) => String(item._id) === String(variant._id))
                    : null;
                if (current) variant.sku = current.sku;
                else variant.sku = "";
            }
            await assignAutoSkus(incoming);
            assertVariantCounts(product.productType, incoming);
            const keepIds = incoming.filter((v) => v._id && isObjectId(v._id)).map((v) => String(v._id));
            const toDelete = existing.filter((v) => !keepIds.includes(String(v._id)));
            for (const variant of toDelete) {
                await deleteCloudinaryImages(variant.images);
                await require("../models/StockBalance").deleteMany({ variant: variant._id });
                await variant.deleteOne();
            }

            for (const variant of incoming) {
                await ensureSkuAvailable(variant.sku, variant._id);
                if (variant._id && isObjectId(variant._id)) {
                    const current = existing.find((v) => String(v._id) === String(variant._id));
                    if (!current) continue;
                    Object.assign(current, {
                        name: variant.name,
                        quantity: variant.quantity,
                        unit: variant.unit,
                        sku: variant.sku,
                        mrp: variant.mrp,
                        sellingPrice: variant.sellingPrice,
                        stock: variant.originalStock !== undefined ? current.stock : variant.stock,
                        reservedStock: variant.reservedStock,
                        lowStockThreshold: variant.lowStockThreshold,
                        maxOrderQty: variant.maxOrderQty,
                        attributes: variant.attributes,
                        status: variant.status,
                        sortOrder: variant.sortOrder,
                    });
                    if (variant.barcode) current.barcode = variant.barcode;
                    else current.barcode = undefined;
                    let removedImages = [];
                    if (variant.keepImages) {
                        const keep = new Set(variant.keepImages.map((img) => String(img?._id)));
                        removedImages = current.images.filter((img) => !keep.has(String(img._id)));
                        if (removedImages.length) {
                            current.images = normalizeImages(current.images.filter((img) => keep.has(String(img._id))));
                        }
                    }
                    await current.save();
                    // Apply only the admin's change so orders placed while the form was open are kept.
                    const stockDelta = variant.originalStock !== undefined ? variant.stock - variant.originalStock : 0;
                    if (stockDelta) {
                        await require("../services/stock.service").applyProductionDelta(current, stockDelta);
                    }
                    if (removedImages.length) await deleteCloudinaryImages(removedImages);
                    if (!variant.barcode) await ProductVariant.updateOne({ _id: current._id }, { $unset: { barcode: 1 } });
                } else {
                    const { _id, keepImages, ...rest } = variant;
                    const createdVariant = await ProductVariant.create({ ...rest, product: product._id, images: [] });
                    await require("../services/stock.service").seedVariantStock([createdVariant.toObject()]);
                }
            }
        } else {
            const count = await ProductVariant.countDocuments({ product: product._id });
            assertVariantCounts(product.productType, Array.from({ length: count }));
        }

        await product.save();
        const populated = await populateProduct(Product.findById(product._id)).lean();
        const variants = await ProductVariant.find({ product: product._id }).sort({ sortOrder: 1 }).lean();
        res.json({ success: true, message: "Product updated", data: summarizeProduct(populated, variants) });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Duplicate product slug, SKU, or barcode" });
        next(error);
    }
};

const changeProductStatus = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const { status } = req.body;
        if (!PRODUCT_STATUSES.includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE, INACTIVE, or DRAFT" });
        const product = await Product.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        res.json({ success: true, message: `Product ${status}`, data: product });
    } catch (error) { next(error); }
};

const deleteProduct = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findByIdAndDelete(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const variants = await ProductVariant.find({ product: product._id });
        await Promise.all(variants.map((variant) => deleteCloudinaryImages(variant.images)));
        await require("../models/StockBalance").deleteMany({ product: product._id });
        await ProductVariant.deleteMany({ product: product._id });
        await deleteCloudinaryImages(product.images);
        res.json({ success: true, message: "Product deleted" });
    } catch (error) { next(error); }
};

const addProductImages = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const uploaded = filesToImages(req.files || [], product.images.length);
        if (!uploaded.length) return res.status(400).json({ success: false, message: "At least one image is required" });
        if (product.images.length + uploaded.length > 10)
            return res.status(400).json({ success: false, message: "Maximum 10 images allowed" });
        product.images = normalizeImages([...product.images, ...uploaded]);
        await product.save();
        res.json({ success: true, message: "Images added", data: product.images });
    } catch (error) { next(error); }
};

const reorderProductImages = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const order = parseJSON(req.body.order, req.body.order);
        if (!Array.isArray(order) || !order.length)
            return res.status(400).json({ success: false, message: "Image order is required" });

        const mapped = order.map((id, index) => {
            const img = product.images.find((item) => String(item._id) === String(id));
            return img ? { ...img.toObject(), sortOrder: index } : null;
        }).filter(Boolean);

        if (mapped.length !== product.images.length)
            return res.status(400).json({ success: false, message: "Image order must include every product image" });

        product.images = normalizeImages(mapped);
        await product.save();
        res.json({ success: true, message: "Images reordered", data: product.images });
    } catch (error) { next(error); }
};

const setPrimaryProductImage = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id) || !isObjectId(req.params.imageId))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const target = product.images.id(req.params.imageId);
        if (!target) return res.status(404).json({ success: false, message: "Image not found" });
        product.images.forEach((img) => { img.isPrimary = String(img._id) === String(target._id); });
        await product.save();
        res.json({ success: true, message: "Primary image updated", data: product.images });
    } catch (error) { next(error); }
};

const deleteProductImage = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id) || !isObjectId(req.params.imageId))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const target = product.images.id(req.params.imageId);
        if (!target) return res.status(404).json({ success: false, message: "Image not found" });
        if (product.images.length === 1)
            return res.status(400).json({ success: false, message: "Product must keep at least one image" });
        await deleteCloudinaryImages([target]);
        target.deleteOne();
        product.images = normalizeImages(product.images);
        await product.save();
        res.json({ success: true, message: "Image deleted", data: product.images });
    } catch (error) { next(error); }
};

const createVariant = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        if (product.productType === "SIMPLE")
            return res.status(400).json({ success: false, message: "Simple products can have only one variant" });

        const variant = normalizeVariantInput(req.body, 0);
        await assignAutoSkus([variant], { force: true });
        await ensureSkuAvailable(variant.sku);
        const created = await ProductVariant.create({
            ...variant,
            product: product._id,
            images: normalizeImages(filesToImages(req.files || [])),
        });
        await require("../services/stock.service").seedVariantStock([created.toObject()]);
        res.status(201).json({ success: true, message: "Variant created", data: created });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        if (error.code === 11000) return res.status(409).json({ success: false, message: "SKU or barcode already exists" });
        next(error);
    }
};

const updateVariant = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id) || !isObjectId(req.params.variantId))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const variant = await ProductVariant.findOne({ _id: req.params.variantId, product: req.params.id });
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });

        const merged = normalizeVariantInput({ ...variant.toObject(), ...req.body, attributes: req.body.attributes ?? variant.attributes }, 0);
        merged.sku = variant.sku;
        await ensureSkuAvailable(merged.sku, variant._id);
        Object.assign(variant, {
            name: merged.name,
            quantity: merged.quantity,
            unit: merged.unit,
            sku: merged.sku,
            mrp: merged.mrp,
            sellingPrice: merged.sellingPrice,
            stock: merged.stock,
            reservedStock: merged.reservedStock,
            lowStockThreshold: merged.lowStockThreshold,
            maxOrderQty: merged.maxOrderQty,
            attributes: merged.attributes,
            status: merged.status,
            sortOrder: merged.sortOrder,
        });
        if (merged.barcode) variant.barcode = merged.barcode;
        else variant.barcode = undefined;

        if (req.files?.length) {
            if (variant.images.length + req.files.length > 10)
                return res.status(400).json({ success: false, message: "Maximum 10 variant images allowed" });
            variant.images = normalizeImages([...variant.images, ...filesToImages(req.files, variant.images.length)]);
        }

        await variant.save();
        if (!merged.barcode) await ProductVariant.updateOne({ _id: variant._id }, { $unset: { barcode: 1 } });
        res.json({ success: true, message: "Variant updated", data: variant });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ success: false, message: error.message });
        if (error.code === 11000) return res.status(409).json({ success: false, message: "SKU or barcode already exists" });
        next(error);
    }
};

const changeVariantStatus = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.variantId)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const { status } = req.body;
        if (!["ACTIVE", "INACTIVE"].includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });
        const variant = await ProductVariant.findOneAndUpdate(
            { _id: req.params.variantId, product: req.params.id },
            { status },
            { returnDocument: "after" }
        );
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });
        res.json({ success: true, message: `Variant ${status}`, data: variant });
    } catch (error) { next(error); }
};

const updateVariantStock = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.variantId)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const variant = await ProductVariant.findOne({ _id: req.params.variantId, product: req.params.id });
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });

        const stockService = require("../services/stock.service");
        if (req.body.stock !== undefined) {
            const nextStock = Number(req.body.stock);
            if (!Number.isFinite(nextStock) || nextStock < 0) return res.status(400).json({ success: false, message: "Stock must be 0 or greater" });
            await stockService.adjustProductionStock(variant, nextStock);
        }
        if (req.body.lowStockThreshold !== undefined) variant.lowStockThreshold = Number(req.body.lowStockThreshold) || 0;
        if (req.body.maxOrderQty !== undefined) variant.maxOrderQty = Math.max(1, Number(req.body.maxOrderQty) || 1);

        await variant.save();
        const fresh = await ProductVariant.findById(variant._id);
        res.json({
            success: true,
            message: "Stock updated",
            data: { ...fresh.toObject(), availableStock: availableStock(fresh) },
        });
    } catch (error) { next(error); }
};

const deleteVariant = async (req, res, next) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        const count = await ProductVariant.countDocuments({ product: product._id });
        if (count <= 1) return res.status(400).json({ success: false, message: "Product must keep at least one variant" });
        if (product.productType === "SIMPLE")
            return res.status(400).json({ success: false, message: "Simple products must keep their default variant" });

        const variant = await ProductVariant.findOneAndDelete({ _id: req.params.variantId, product: product._id });
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });
        await require("../models/StockBalance").deleteMany({ variant: variant._id });
        await deleteCloudinaryImages(variant.images);
        res.json({ success: true, message: "Variant deleted" });
    } catch (error) { next(error); }
};

module.exports = {
    getNextSkus, createProduct, getProducts, getProductById, updateProduct, changeProductStatus, deleteProduct,
    addProductImages, reorderProductImages, setPrimaryProductImage, deleteProductImage,
    createVariant, updateVariant, changeVariantStatus, updateVariantStock, deleteVariant,
};
