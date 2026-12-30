const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

require("./upload");

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

const storage = new CloudinaryStorage({
    cloudinary,
    params: async () => ({
        folder: "grocerease/products",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: [{ width: 1200, height: 1200, crop: "limit", quality: "auto:eco", fetch_format: "auto" }],
        public_id: `prd-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
    }),
});

const upload = multer({
    storage,
    limits: { fileSize: MAX_BYTES, files: 10 },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED.has(file.mimetype)) {
            const err = new Error("Only JPG, PNG, or WebP images are allowed");
            err.status = 400;
            return cb(err);
        }
        cb(null, true);
    },
});

const handleUploadError = (err, res) => {
    const msg =
        err.code === "LIMIT_FILE_SIZE" ? "Each image must be under 2 MB"
        : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? "Maximum 10 images allowed"
        : err.message || "Upload failed";
    return res.status(err.status || 400).json({ success: false, message: msg });
};

const receiveProductImages = (req, res, next) => {
    upload.array("images", 10)(req, res, (err) => {
        if (!err) return next();
        return handleUploadError(err, res);
    });
};

const receiveVariantImages = (req, res, next) => {
    upload.array("images", 10)(req, res, (err) => {
        if (!err) return next();
        return handleUploadError(err, res);
    });
};

module.exports = { receiveProductImages, receiveVariantImages };
