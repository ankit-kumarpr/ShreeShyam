const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const allowedMime = new Set([
    "image/jpeg", "image/png", "image/webp", "image/avif", "application/pdf",
]);

const storage = new CloudinaryStorage({
    cloudinary,
    params: async (req, file) => ({
        folder:         "grocerease/employees",
        resource_type:  file.mimetype === "application/pdf" ? "raw" : "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "avif", "pdf"],
        public_id: `${Date.now()}-${Math.round(Math.random() * 1e6)}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
    }),
});

const employeeUpload = multer({
    storage,
    limits: { fileSize: 8 * 1024 * 1024, files: 15 },
    fileFilter: (req, file, cb) => {
        if (!allowedMime.has(file.mimetype)) {
            const err = new Error("Only jpg, png, webp, avif, or pdf files allowed");
            err.status = 400;
            return cb(err);
        }
        cb(null, true);
    },
});

const receiveEmployeeDocuments = (req, res, next) => {
    employeeUpload.fields([{ name: "documents", maxCount: 15 }])(req, res, (err) => {
        if (!err) return next();
        const message =
            err.code === "LIMIT_FILE_SIZE"
                ? "Each file must be 8 MB or smaller"
                : err.message || "Could not upload documents";
        return res.status(err.status || 400).json({ success: false, message });
    });
};

// Returns Cloudinary URL + meta from uploaded file
const toDocumentMeta = (file) => {
    if (!file) return null;
    return {
        url:          file.path,          // Cloudinary secure URL
        originalName: file.originalname,
        mimeType:     file.mimetype,
        size:         file.size,
        uploadedAt:   new Date(),
    };
};

// Delete from Cloudinary by public_id extracted from URL
const removeLocalFile = async (doc) => {
    if (!doc?.url) return;
    try {
        // Extract public_id from URL: everything after /upload/ and before extension
        const match = doc.url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[^.]+)?$/);
        if (match?.[1]) {
            const resourceType = doc.mimeType === "application/pdf" ? "raw" : "image";
            await cloudinary.uploader.destroy(match[1], { resource_type: resourceType });
        }
    } catch { /* ignore cleanup errors */ }
};

module.exports = { receiveEmployeeDocuments, toDocumentMeta, removeLocalFile };
