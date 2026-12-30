const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

// cloudinary already configured in upload.js — just reuse
const storage = new CloudinaryStorage({
    cloudinary,
    params: async (req, file) => ({
        folder: "grocerease/categories",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
        transformation: [{ width: 400, height: 400, crop: "fill", quality: "auto:eco", fetch_format: "auto" }],
        public_id: `cat-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
    }),
});

const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith("image/")) {
            const err = new Error("Only image files are allowed");
            err.status = 400;
            return cb(err);
        }
        cb(null, true);
    },
});

const receiveCategoryImage = (req, res, next) => {
    upload.single("image")(req, res, (err) => {
        if (!err) return next();
        const msg = err.code === "LIMIT_FILE_SIZE" ? "Image must be under 2 MB" : err.message || "Upload failed";
        return res.status(err.status || 400).json({ success: false, message: msg });
    });
};

module.exports = { receiveCategoryImage };
