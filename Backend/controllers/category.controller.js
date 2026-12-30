const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;
const Category = require("../models/Category");
const SubCategory = require("../models/SubCategory");
const Product = require("../models/Product");
const Banner = require("../models/Banner");
const { slugify } = require("../utils/slugify");

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (page, limit) => ({
    pageNum:  Math.max(parseInt(page,  10) || 1, 1),
    limitNum: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100),
});

const deleteCloudinaryImage = async (publicId) => {
    if (!publicId) return;
    try { await cloudinary.uploader.destroy(publicId, { resource_type: "image" }); } catch { /* ignore */ }
};

// ── Category CRUD ─────────────────────────────────────────────────────────────

const createCategory = async (req, res, next) => {
    try {
        const { name, description, status, sortOrder } = req.body;
        if (!name?.trim()) return res.status(400).json({ success: false, message: "Category name is required" });

        const slug = slugify(name);
        const image = req.file?.path ?? null;
        const imagePublicId = req.file?.filename ?? null;

        const category = await Category.create({
            name: name.trim(), slug, description: description?.trim() || "",
            status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
            sortOrder: parseInt(sortOrder, 10) || 0,
            image, imagePublicId,
            createdBy: req.user._id,
        });

        res.status(201).json({ success: true, message: "Category created", data: category });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Category name already exists" });
        next(error);
    }
};

const getCategories = async (req, res, next) => {
    try {
        const { search, status, page = 1, limit = 10 } = req.query;
        const { pageNum, limitNum } = parsePagination(page, limit);
        const filter = {};
        if (status && ["ACTIVE", "INACTIVE"].includes(status)) filter.status = status;
        if (search) filter.name = { $regex: esc(search), $options: "i" };

        const [total, data] = await Promise.all([
            Category.countDocuments(filter),
            Category.find(filter).sort({ sortOrder: 1, createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
        ]);

        res.json({ success: true, data, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } });
    } catch (error) { next(error); }
};

const getCategoryById = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const category = await Category.findById(req.params.id).lean();
        if (!category) return res.status(404).json({ success: false, message: "Category not found" });
        res.json({ success: true, data: category });
    } catch (error) { next(error); }
};

const updateCategory = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const category = await Category.findById(req.params.id);
        if (!category) return res.status(404).json({ success: false, message: "Category not found" });

        const { name, description, sortOrder } = req.body;
        if (name) { category.name = name.trim(); category.slug = slugify(name); }
        if (description !== undefined) category.description = description.trim();
        if (sortOrder !== undefined) category.sortOrder = parseInt(sortOrder, 10) || 0;

        if (req.file) {
            await deleteCloudinaryImage(category.imagePublicId);
            category.image = req.file.path;
            category.imagePublicId = req.file.filename;
        }

        await category.save();
        res.json({ success: true, message: "Category updated", data: category });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Category name already exists" });
        next(error);
    }
};

const changeCategoryStatus = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const { status } = req.body;
        if (!["ACTIVE", "INACTIVE"].includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });
        const category = await Category.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
        if (!category) return res.status(404).json({ success: false, message: "Category not found" });
        res.json({ success: true, message: `Category ${status}`, data: category });
    } catch (error) { next(error); }
};

const deleteCategory = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const linked = await SubCategory.countDocuments({ category: req.params.id });
        if (linked > 0)
            return res.status(400).json({ success: false, message: `Cannot delete — ${linked} sub-categor${linked > 1 ? "ies" : "y"} linked. Remove them first.` });

        const linkedProducts = await Product.countDocuments({ category: req.params.id });
        if (linkedProducts > 0)
            return res.status(400).json({ success: false, message: `Cannot delete — ${linkedProducts} product${linkedProducts > 1 ? "s" : ""} linked. Remove them first.` });

        const category = await Category.findByIdAndDelete(req.params.id);
        if (!category) return res.status(404).json({ success: false, message: "Category not found" });
        await Banner.updateMany({ categories: category._id }, { $pull: { categories: category._id } });

        await deleteCloudinaryImage(category.imagePublicId);
        res.json({ success: true, message: "Category deleted" });
    } catch (error) { next(error); }
};

// ── SubCategory CRUD ──────────────────────────────────────────────────────────

const createSubCategory = async (req, res, next) => {
    try {
        const { name, category, description, status, sortOrder } = req.body;
        if (!name?.trim()) return res.status(400).json({ success: false, message: "Sub-category name is required" });
        if (!mongoose.Types.ObjectId.isValid(category))
            return res.status(400).json({ success: false, message: "Valid category ID is required" });

        const cat = await Category.findById(category);
        if (!cat) return res.status(404).json({ success: false, message: "Parent category not found" });

        const slug = slugify(name);
        const image = req.file?.path ?? null;
        const imagePublicId = req.file?.filename ?? null;

        const sub = await SubCategory.create({
            name: name.trim(), slug, category,
            description: description?.trim() || "",
            status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
            sortOrder: parseInt(sortOrder, 10) || 0,
            image, imagePublicId,
            createdBy: req.user._id,
        });

        const populated = await SubCategory.findById(sub._id).populate("category", "name slug").lean();
        res.status(201).json({ success: true, message: "Sub-category created", data: populated });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Sub-category name already exists in this category" });
        next(error);
    }
};

const getSubCategories = async (req, res, next) => {
    try {
        const { search, status, category, page = 1, limit = 10 } = req.query;
        const { pageNum, limitNum } = parsePagination(page, limit);
        const filter = {};
        if (status && ["ACTIVE", "INACTIVE"].includes(status)) filter.status = status;
        if (category && mongoose.Types.ObjectId.isValid(category)) filter.category = category;
        if (search) filter.name = { $regex: esc(search), $options: "i" };

        const [total, data] = await Promise.all([
            SubCategory.countDocuments(filter),
            SubCategory.find(filter)
                .populate("category", "name slug")
                .sort({ sortOrder: 1, createdAt: -1 })
                .skip((pageNum - 1) * limitNum)
                .limit(limitNum)
                .lean(),
        ]);

        res.json({ success: true, data, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1, limit: limitNum } });
    } catch (error) { next(error); }
};

const getSubCategoryById = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const sub = await SubCategory.findById(req.params.id).populate("category", "name slug").lean();
        if (!sub) return res.status(404).json({ success: false, message: "Sub-category not found" });
        res.json({ success: true, data: sub });
    } catch (error) { next(error); }
};

const getSubCategoriesByCategory = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.categoryId))
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        const data = await SubCategory.find({ category: req.params.categoryId, status: "ACTIVE" })
            .sort({ sortOrder: 1, name: 1 }).lean();
        res.json({ success: true, data });
    } catch (error) { next(error); }
};

const updateSubCategory = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });

        const sub = await SubCategory.findById(req.params.id);
        if (!sub) return res.status(404).json({ success: false, message: "Sub-category not found" });

        const { name, category, description, sortOrder } = req.body;
        if (name) { sub.name = name.trim(); sub.slug = slugify(name); }
        if (category && mongoose.Types.ObjectId.isValid(category)) {
            const cat = await Category.findById(category);
            if (!cat) return res.status(404).json({ success: false, message: "Parent category not found" });
            sub.category = category;
        }
        if (description !== undefined) sub.description = description.trim();
        if (sortOrder !== undefined) sub.sortOrder = parseInt(sortOrder, 10) || 0;

        if (req.file) {
            await deleteCloudinaryImage(sub.imagePublicId);
            sub.image = req.file.path;
            sub.imagePublicId = req.file.filename;
        }

        await sub.save();
        const populated = await SubCategory.findById(sub._id).populate("category", "name slug").lean();
        res.json({ success: true, message: "Sub-category updated", data: populated });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Sub-category name already exists in this category" });
        next(error);
    }
};

const changeSubCategoryStatus = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const { status } = req.body;
        if (!["ACTIVE", "INACTIVE"].includes(status))
            return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });
        const sub = await SubCategory.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" }).populate("category", "name");
        if (!sub) return res.status(404).json({ success: false, message: "Sub-category not found" });
        res.json({ success: true, message: `Sub-category ${status}`, data: sub });
    } catch (error) { next(error); }
};

const deleteSubCategory = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id))
            return res.status(400).json({ success: false, message: "Invalid ID" });
        const linkedProducts = await Product.countDocuments({ subCategory: req.params.id });
        if (linkedProducts > 0)
            return res.status(400).json({ success: false, message: `Cannot delete — ${linkedProducts} product${linkedProducts > 1 ? "s" : ""} linked. Remove them first.` });

        const sub = await SubCategory.findByIdAndDelete(req.params.id);
        if (!sub) return res.status(404).json({ success: false, message: "Sub-category not found" });
        await deleteCloudinaryImage(sub.imagePublicId);
        res.json({ success: true, message: "Sub-category deleted" });
    } catch (error) { next(error); }
};

module.exports = {
    createCategory, getCategories, getCategoryById, updateCategory, changeCategoryStatus, deleteCategory,
    createSubCategory, getSubCategories, getSubCategoryById, getSubCategoriesByCategory, updateSubCategory, changeSubCategoryStatus, deleteSubCategory,
};
