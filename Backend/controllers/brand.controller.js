const Brand = require("../models/Brand");
const Product = require("../models/Product");
const {
    esc, parsePagination, isObjectId, uniqueSlug, deleteCloudinaryImage,
} = require("../utils/catalogHelpers");

const createBrand = async (req, res, next) => {
    try {
        const { name, description, status, sortOrder } = req.body;
        if (!name?.trim()) return res.status(400).json({ success: false, message: "Brand name is required" });

        const brand = await Brand.create({
            name: name.trim(),
            slug: await uniqueSlug(Brand, name),
            description: description?.trim() || "",
            status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
            sortOrder: parseInt(sortOrder, 10) || 0,
            logo: req.file?.path ?? null,
            logoPublicId: req.file?.filename ?? null,
            createdBy: req.user._id,
        });

        res.status(201).json({ success: true, message: "Brand created", data: brand });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Brand name already exists" });
        next(error);
    }
};

const getBrands = async (req, res, next) => {
    try {
        const { search, status, page = 1, limit = 10 } = req.query;
        const { pageNum, limitNum } = parsePagination(page, limit);
        const filter = {};
        if (status && ["ACTIVE", "INACTIVE"].includes(status)) filter.status = status;
        if (search) filter.name = { $regex: esc(search), $options: "i" };

        const [total, data] = await Promise.all([
            Brand.countDocuments(filter),
            Brand.find(filter).sort({ sortOrder: 1, createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        ]);

        res.json({ success: true, data, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } });
    } catch (error) { next(error); }
};

const getBrandById = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const brand = await Brand.findById(req.params.id).lean();
        if (!brand) return res.status(404).json({ success: false, message: "Brand not found" });
        res.json({ success: true, data: brand });
    } catch (error) { next(error); }
};

const updateBrand = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const brand = await Brand.findById(req.params.id);
        if (!brand) return res.status(404).json({ success: false, message: "Brand not found" });

        const { name, description, sortOrder } = req.body;
        if (name !== undefined) {
            if (!name.trim()) return res.status(400).json({ success: false, message: "Brand name cannot be empty" });
            brand.name = name.trim();
            brand.slug = await uniqueSlug(Brand, name, brand._id);
        }
        if (description !== undefined) brand.description = description.trim();
        if (sortOrder !== undefined) brand.sortOrder = parseInt(sortOrder, 10) || 0;

        if (req.file) {
            await deleteCloudinaryImage(brand.logoPublicId);
            brand.logo = req.file.path;
            brand.logoPublicId = req.file.filename;
        }

        await brand.save();
        res.json({ success: true, message: "Brand updated", data: brand });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Brand name already exists" });
        next(error);
    }
};

const changeBrandStatus = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const { status } = req.body;
        if (!["ACTIVE", "INACTIVE"].includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });
        const brand = await Brand.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
        if (!brand) return res.status(404).json({ success: false, message: "Brand not found" });
        res.json({ success: true, message: `Brand ${status}`, data: brand });
    } catch (error) { next(error); }
};

const deleteBrand = async (req, res, next) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ID" });
        const linked = await Product.countDocuments({ brand: req.params.id });
        if (linked > 0)
            return res.status(400).json({ success: false, message: `Cannot delete — ${linked} product${linked > 1 ? "s" : ""} linked. Reassign them first.` });

        const brand = await Brand.findByIdAndDelete(req.params.id);
        if (!brand) return res.status(404).json({ success: false, message: "Brand not found" });
        await deleteCloudinaryImage(brand.logoPublicId);
        res.json({ success: true, message: "Brand deleted" });
    } catch (error) { next(error); }
};

module.exports = { createBrand, getBrands, getBrandById, updateBrand, changeBrandStatus, deleteBrand };
