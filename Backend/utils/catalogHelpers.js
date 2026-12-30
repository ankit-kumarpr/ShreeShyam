const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;
const { slugify } = require("./slugify");

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (page, limit) => ({
    pageNum: Math.max(parseInt(page, 10) || 1, 1),
    limitNum: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100),
});

const parseJSON = (value, fallback) => {
    if (value === undefined || value === null || value === "") return fallback;
    if (typeof value === "object") return value;
    try { return JSON.parse(value); } catch { return fallback; }
};

const parseBool = (value, fallback = true) => {
    if (value === undefined || value === null || value === "") return fallback;
    if (typeof value === "boolean") return value;
    const s = String(value).trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(s)) return true;
    if (["false", "0", "no", "off"].includes(s)) return false;
    return fallback;
};

const isObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const uniqueSlug = async (Model, base, excludeId = null) => {
    const root = slugify(base) || `item-${Date.now()}`;
    let slug = root;
    let i = 2;
    while (true) {
        const filter = { slug };
        if (excludeId) filter._id = { $ne: excludeId };
        const exists = await Model.exists(filter);
        if (!exists) return slug;
        slug = `${root}-${i++}`;
    }
};

const filesToImages = (files = [], startOrder = 0) =>
    files.map((file, index) => ({
        url: file.path,
        publicId: file.filename,
        isPrimary: startOrder === 0 && index === 0,
        sortOrder: startOrder + index,
    }));

const normalizeImages = (images = []) => {
    const list = images.map((img, index) => ({
        _id: img._id,
        url: img.url,
        publicId: img.publicId || null,
        isPrimary: Boolean(img.isPrimary),
        sortOrder: Number.isFinite(img.sortOrder) ? img.sortOrder : index,
    })).sort((a, b) => a.sortOrder - b.sortOrder);

    if (!list.length) return list;
    if (!list.some((img) => img.isPrimary)) list[0].isPrimary = true;
    let primarySeen = false;
    return list.map((img, index) => {
        const isPrimary = img.isPrimary && !primarySeen;
        if (isPrimary) primarySeen = true;
        return { ...img, isPrimary, sortOrder: index };
    });
};

const deleteCloudinaryImage = async (publicId) => {
    if (!publicId) return;
    try { await cloudinary.uploader.destroy(publicId, { resource_type: "image" }); } catch { /* ignore */ }
};

const deleteCloudinaryImages = async (images = []) => {
    await Promise.all(images.map((img) => deleteCloudinaryImage(img.publicId)));
};

const availableStock = (variant) => Math.max(0, (variant.stock || 0) - (variant.reservedStock || 0));

module.exports = {
    esc,
    parsePagination,
    parseJSON,
    parseBool,
    isObjectId,
    uniqueSlug,
    filesToImages,
    normalizeImages,
    deleteCloudinaryImage,
    deleteCloudinaryImages,
    availableStock,
};
