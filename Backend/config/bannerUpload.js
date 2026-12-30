const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

require("./upload");

const MAX_BANNER_BYTES = 2 * 1024 * 1024;

const storage = new CloudinaryStorage({
    cloudinary,
    params: async () => ({
        folder: "grocerease/banners",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
        transformation: [{
            width: 1600,
            height: 700,
            crop: "limit",
            quality: "auto:eco",
            fetch_format: "auto",
        }],
        public_id: `banner-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
    }),
});

const upload = multer({
    storage,
    limits: { fileSize: MAX_BANNER_BYTES },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith("image/")) {
            const err = new Error("Only image files are allowed");
            err.status = 400;
            return cb(err);
        }
        cb(null, true);
    },
});

const receiveBannerImage = (req, res, next) => {
    upload.single("image")(req, res, (err) => {
        if (!err) return next();
        const msg = err.code === "LIMIT_FILE_SIZE" ? "Image must be under 2 MB" : err.message || "Upload failed";
        return res.status(err.status || 400).json({ success: false, message: msg });
    });
};

module.exports = { receiveBannerImage };
