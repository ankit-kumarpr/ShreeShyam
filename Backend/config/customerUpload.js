const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

require("./upload");

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

const storage = new CloudinaryStorage({
    cloudinary,
    params: async () => ({
        folder: "grocerease/customers",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face", quality: "auto:eco", fetch_format: "auto" }],
        public_id: `customer-avatar-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
    }),
});

const upload = multer({
    storage,
    limits: { fileSize: MAX_BYTES, files: 1 },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED.has(file.mimetype)) {
            const err = new Error("Only JPG, PNG, or WebP images are allowed");
            err.status = 400;
            return cb(err);
        }
        cb(null, true);
    },
});

const receiveCustomerAvatar = (req, res, next) => {
    upload.single("avatar")(req, res, (err) => {
        if (!err) return next();
        const msg = err.code === "LIMIT_FILE_SIZE" ? "Photo must be under 2 MB" : err.message || "Upload failed";
        return res.status(err.status || 400).json({ success: false, message: msg });
    });
};

module.exports = { receiveCustomerAvatar };
