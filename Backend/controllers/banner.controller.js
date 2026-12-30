const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;
const Banner = require("../models/Banner");
const Category = require("../models/Category");
const { parseJSON } = require("../utils/catalogHelpers");

const HERO_TYPES = ["WEBSITE", "APPLICATION", "PROMOTION"];
const BANNER_TYPES = [...HERO_TYPES, "CATEGORY"];
const TYPE_ERROR = "Type must be WEBSITE, APPLICATION, PROMOTION or CATEGORY";

const resolveCategories = async (value) => {
    const list = parseJSON(value, []);
    const ids = [...new Set((Array.isArray(list) ? list : []).map(String))];
    if (!ids.length) return { error: "Select at least one category" };
    if (!ids.every((id) => mongoose.Types.ObjectId.isValid(id))) return { error: "Invalid category" };
    const found = await Category.countDocuments({ _id: { $in: ids } });
    if (found !== ids.length) return { error: "One or more categories were not found" };
    return { ids };
};

const parsePagination = (page, limit) => ({
    pageNum:  Math.max(parseInt(page,  10) || 1, 1),
    limitNum: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100),
});

const deleteCloudinaryImage = async (publicId) => {
    if (!publicId) return;
    try { await cloudinary.uploader.destroy(publicId, { resource_type: "image" }); } catch { /* ignore */ }
};

const createBanner = async (req, res, next) => {
    try {
        const { type, status, sortOrder, categories } = req.body;

        if (!BANNER_TYPES.includes(type))
            return res.status(400).json({ success: false, message: TYPE_ERROR });
        if (!req.file)
            return res.status(400).json({ success: false, message: "Banner image is required" });

        let categoryIds = [];
        if (type === "CATEGORY") {
            const resolved = await resolveCategories(categories);
            if (resolved.error) {
                await deleteCloudinaryImage(req.file.filename);
                return res.status(400).json({ success: false, message: resolved.error });
            }
            categoryIds = resolved.ids;
        }

        const banner = await Banner.create({
            type,
            categories: categoryIds,
            status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
            sortOrder: parseInt(sortOrder, 10) || 0,
            image: req.file.path,
            imagePublicId: req.file.filename,
            createdBy: req.user._id,
        });

        res.status(201).json({ success: true, message: "Banner created", data: banner });
    } catch (error) { next(error); }
};

const getBanners = async (req, res, next) => {
    try {
        const { status, type, category, page = 1, limit = 10 } = req.query;
        const { pageNum, limitNum } = parsePagination(page, limit);
        const filter = {};

        if (status && ["ACTIVE", "INACTIVE"].includes(status)) filter.status = status;
        if (type && BANNER_TYPES.includes(type)) filter.type = type;
        if (category && mongoose.Types.ObjectId.isValid(category)) filter.categories = category;

        const [total, data] = await Promise.all([
            Banner.countDocuments(filter),
            Banner.find(filter)
                .populate("categories", "name")
                .sort({ sortOrder: 1, createdAt: -1 })
                .skip((pageNum - 1) * limitNum)
                .limit(limitNum)
                .lean(),
        ]);

        res.json({
            success: true,
            data,
            pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum },
        });
    } catch (error) { next(error); }
};

const getBannerById = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const banner = await Banner.findById(req.params.id).populate("categories", "name").lean();
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

        res.json({ success: true, data: banner });
    } catch (error) { next(error); }
};

/** Public — active hero banners for website or app */
const getActiveBanners = async (req, res, next) => {
    try {
        const { type } = req.query;
        if (!type || !HERO_TYPES.includes(type))
            return res.status(400).json({ success: false, message: "Query type must be WEBSITE, APPLICATION or PROMOTION" });

        const { wrapCache } = require("../utils/cache");
        const data = await wrapCache(`banners|${type}`, 10000, () =>
            Banner.find({ type, status: "ACTIVE" })
                .sort({ sortOrder: 1, createdAt: -1 })
                .select("image sortOrder type")
                .lean()
        );

        res.set("Cache-Control", "public, max-age=10");
        res.json({ success: true, data });
    } catch (error) { next(error); }
};

const updateBanner = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const banner = await Banner.findById(req.params.id);
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

        const { type, sortOrder, categories } = req.body;

        if (type !== undefined) {
            if (!BANNER_TYPES.includes(type))
                return res.status(400).json({ success: false, message: TYPE_ERROR });
            banner.type = type;
        }
        if (banner.type !== "CATEGORY") {
            banner.categories = [];
        } else if (categories !== undefined || !banner.categories.length) {
            const resolved = await resolveCategories(categories);
            if (resolved.error) {
                await deleteCloudinaryImage(req.file?.filename);
                return res.status(400).json({ success: false, message: resolved.error });
            }
            banner.categories = resolved.ids;
        }
        if (sortOrder !== undefined) banner.sortOrder = parseInt(sortOrder, 10) || 0;

        if (req.file) {
            await deleteCloudinaryImage(banner.imagePublicId);
            banner.image = req.file.path;
            banner.imagePublicId = req.file.filename;
        }

        await banner.save();
        res.json({ success: true, message: "Banner updated", data: banner });
    } catch (error) { next(error); }
};

const changeBannerStatus = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const { status } = req.body;
        if (!["ACTIVE", "INACTIVE"].includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });

        const banner = await Banner.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

        res.json({ success: true, message: `Banner ${status}`, data: banner });
    } catch (error) { next(error); }
};

const deleteBanner = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const banner = await Banner.findByIdAndDelete(req.params.id);
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

        await deleteCloudinaryImage(banner.imagePublicId);
        res.json({ success: true, message: "Banner deleted" });
    } catch (error) { next(error); }
};

module.exports = {
    createBanner,
    getBanners,
    getBannerById,
    getActiveBanners,
    updateBanner,
    changeBannerStatus,
    deleteBanner,
};
